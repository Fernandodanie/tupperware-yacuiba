import re
import urllib.parse
import urllib.request
import pytest
from playwright.sync_api import sync_playwright

import os
BASE_URL = os.environ.get('BASE_URL', 'http://localhost:8080')
WA_NUMBER = '59172424383'

def test_whatsapp_checkout_flow():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context()
        page = context.new_page()

        # Step 1: Open homepage
        page.goto(BASE_URL)
        page.wait_for_load_state('networkidle')

        # Set auth token in localStorage so checkout is allowed
        page.evaluate("""
            localStorage.setItem('token', 'test_client_token');
            localStorage.setItem('usuario', JSON.stringify({
                id: 999,
                nombre: 'Cliente de Prueba',
                telefono: '72424383',
                rol: 'CLIENTE'
            }));
        """)

        # Add items to cart via window.agregarAlCarrito
        page.evaluate("""
            window.agregarAlCarrito({
                productoId: 1,
                nombre: 'Eco Vaso Prueba 500ml',
                precio: 45.00,
                foto: ''
            });
            window.agregarAlCarrito({
                productoId: 2,
                nombre: 'Modular Redondo #2',
                precio: 60.00,
                foto: ''
            });
        """)

        # Verify badge shows 2 items
        badge = page.locator('#carritoBadge')
        assert badge.inner_text() == '2'

        # Intercept /api/pedidos to track calls and payload
        pedidos_calls = []
        page.route('**/api/pedidos', lambda route: (
            pedidos_calls.append(route.request.post_data_json),
            route.fulfill(
                status=200,
                content_type='application/json',
                body='{"pedido":{"id":777,"total":105.00,"estado":"PENDIENTE"}}'
            )
        ))

        # Open checkout
        page.evaluate("window.abrirCheckout();")
        page.wait_for_selector('#checkoutModal.abierto', state='visible')

        # Fill client details in checkout
        page.fill('#ckNombre', 'Carlos Mendoza')
        page.fill('#ckTelefono', '72424383')
        page.fill('#ckDireccion', 'Av. San Martín #456')

        # Track window.open calls
        opened_urls = []
        def on_open(*args):
            print(f"DEBUG on_open args: {args}")
            if args and args[0]:
                opened_urls.append(args[0])
        page.expose_function('notifyWindowOpen', on_open)
        page.evaluate("""
            window.open = function(...args) {
                window.notifyWindowOpen(...args);
                return { focus: function() {}, close: function() {} };
            };
        """)

        # Click Confirmar Pedido button
        confirm_btn = page.locator('#ckConfirmarBtn')
        confirm_btn.click()

        # Wait for confirmation modal
        page.wait_for_selector('#confirmacionModal.abierto', state='visible')

        # Verify /api/pedidos was called exactly ONCE
        assert len(pedidos_calls) == 1, f"Expected 1 call to /api/pedidos, got {len(pedidos_calls)}"

        # Verify modal content
        num_el = page.locator('#confirmacionNumero')
        assert '#777' in num_el.inner_text()

        wa_btn = page.locator('#btnConfirmacionWA')
        assert wa_btn.is_visible()
        assert 'Enviar resumen por WhatsApp' in wa_btn.inner_text()

        copy_btn = page.locator('#btnConfirmacionCopiar')
        assert copy_btn.is_visible()
        assert 'Copiar mensaje' in copy_btn.inner_text()

        # Check the opened WhatsApp URL
        assert len(opened_urls) >= 1
        wa_url = opened_urls[0]
        assert wa_url.startswith(f'https://wa.me/{WA_NUMBER}')
        assert 'text=' in wa_url

        # Parse text param
        parsed = urllib.parse.urlparse(wa_url)
        query = urllib.parse.parse_qs(parsed.query)
        msg_text = query['text'][0]

        print('\n=== Generated WhatsApp Message ===')
        print(msg_text)

        # Assert message contains key info
        assert 'Pedido #777' in msg_text
        assert 'Carlos Mendoza' in msg_text
        assert '72424383' in msg_text
        assert 'Av. San Martín #456' in msg_text
        assert 'Eco Vaso Prueba 500ml' in msg_text
        assert 'Modular Redondo #2' in msg_text
        assert '105.00' in msg_text
        # Assert NO corrupted characters or replacement character
        assert '\ufffd' not in msg_text
        assert '%EF%BF%BD' not in wa_url
        assert '🛍️' not in msg_text  # ensure no 4-byte emoji causing wa.me 500 error

        # Verify that clicking 'Enviar resumen por WhatsApp' in confirmation modal re-opens URL WITHOUT duplicating order!
        prev_open_count = len(opened_urls)
        wa_btn.click()
        page.wait_for_timeout(300)

        assert len(opened_urls) == prev_open_count + 1
        # Crucial check: /api/pedidos must STILL be exactly 1 call!
        assert len(pedidos_calls) == 1, "Order was duplicated after clicking WhatsApp button!"

        # Verify Copy Message works and provides feedback
        copy_btn.click()
        page.wait_for_timeout(300)
        btn_copy_text = page.locator('#btnCopiarTexto').inner_text()
        assert 'copiado' in btn_copy_text.lower()

        # Check cart state: cart must be emptied
        cart_items = page.evaluate("window.getCarrito();")
        assert len(cart_items) == 0

        # Now test HTTP response of the generated wa_url with real WhatsApp server redirect
        class CatchRedirect(urllib.request.HTTPRedirectHandler):
            def redirect_request(self, req, fp, code, msg, headers, newurl):
                return None

        opener = urllib.request.build_opener(CatchRedirect)
        try:
            opener.open(wa_url)
            redirect_loc = ''
        except urllib.error.HTTPError as e:
            redirect_loc = e.headers.get('Location', '')

        print('\n=== WhatsApp Redirect Location ===')
        print(redirect_loc)
        assert redirect_loc.startswith('https://api.whatsapp.com/send/')
        assert '%EF%BF%BD' not in redirect_loc

        # Verify api.whatsapp.com returns 200 OK (NOT 500!)
        api_req = urllib.request.Request(redirect_loc, headers={
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        })
        try:
            with urllib.request.urlopen(api_req) as api_resp:
                assert api_resp.status == 200
                print(f"api.whatsapp.com returned {api_resp.status} OK!")
        except urllib.error.HTTPError as e:
            pytest.fail(f"api.whatsapp.com failed with HTTP {e.code}: {e.read()[:200]}")

        browser.close()

def test_contacto_whatsapp_link_unchanged():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()
        page.goto(f'{BASE_URL}/contacto.html')
        page.wait_for_load_state('networkidle')

        contact_link = page.locator('a[href*="wa.me/59172424383"]').first
        href = contact_link.get_attribute('href')
        assert href.startswith(f'https://wa.me/{WA_NUMBER}')
        browser.close()
