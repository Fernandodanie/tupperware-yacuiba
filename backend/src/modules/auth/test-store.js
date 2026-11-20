const testUsers = new Map()
const recoveryCodes = new Map()
let seq = 1000

function getNextId() {
	return ++seq
}

module.exports = {
	users: testUsers,
	recoveryCodes,
	getNextId
}
