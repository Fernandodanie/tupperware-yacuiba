const testUsers = new Map()
let seq = 1000

function getNextId() {
	return ++seq
}

module.exports = {
	users: testUsers,
	getNextId
}
