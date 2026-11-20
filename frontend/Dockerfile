# Descarga reproducible de fuentes durante el build (no se versionan ni distribuyen archivos de fuente).
FROM node:22.16.0-bookworm-slim AS fonts
WORKDIR /build
COPY package.json ./
RUN npm install --no-audit --no-fund --ignore-scripts --no-package-lock \
    @fontsource/inter@5.2.8 @fontsource/playfair-display@5.2.8 \
 && mkdir -p /build/fonts \
 && for subset in latin latin-ext; do \
      for weight in 400 500 600 700; do \
        cp "node_modules/@fontsource/inter/files/inter-$subset-$weight-normal.woff2" /build/fonts/; \
      done; \
      for weight in 400 600 700; do \
        for style in normal italic; do \
          if [ "$weight" = "600" ] && [ "$style" = "italic" ]; then continue; fi; \
          cp "node_modules/@fontsource/playfair-display/files/playfair-display-$subset-$weight-$style.woff2" /build/fonts/; \
        done; \
      done; \
    done

FROM nginxinc/nginx-unprivileged:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY security-headers.conf /etc/nginx/snippets/tupperware-security.conf
COPY --from=fonts /build/fonts/ /usr/share/nginx/html/fonts/
COPY *.html /usr/share/nginx/html/
COPY css/ /usr/share/nginx/html/css/
COPY js/ /usr/share/nginx/html/js/
COPY images/ /usr/share/nginx/html/images/
COPY sw.js manifest.webmanifest /usr/share/nginx/html/
COPY admin/ /usr/share/nginx/html/admin/
COPY data-demo/ /usr/share/nginx/html/data-demo/
EXPOSE 80
