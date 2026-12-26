'use strict'
// Local mock-only UI fixture. No provider calls; state is in memory.
const {createServer} = require('./server')
const askFactory = options => async ({role}) => { options.onCall(); await new Promise(resolve => setTimeout(resolve, 200)); return Object.fromEntries(role.fields.map(key => [key, 'MOCK: ' + role.name + ' / ' + key])) }
createServer({OLLAMA_MODEL:'mock'}, ':memory:', askFactory).listen(4179, '127.0.0.1', () => console.log('MOCK UI fixture: http://127.0.0.1:4179/workforce'))
