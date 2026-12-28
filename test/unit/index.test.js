'use strict'

const Test = require('ava').default
const Sinon = require('sinon')
const Config = require('../../src/lib/config')
const Proxyquire = require('proxyquire')

let sandbox
let SetupStub
let SharedStub

Test.beforeEach(() => {
  sandbox = Sinon.createSandbox()
  SetupStub = {
    initialize: sandbox.stub().returns(Promise.resolve()),
    stop: sandbox.stub().returns(Promise.resolve())
  }
  // Util.startingProcess installs process handlers, so the tests only check what it is given
  SharedStub = {
    Util: {
      startingProcess: sandbox.stub().returns(Promise.resolve())
    }
  }
  process.argv = []
  Proxyquire.noPreserveCache() // enable no caching for module requires
})

Test.afterEach(() => {
  sandbox.restore()
  Proxyquire.preserveCache()
})

Test('Commander should start api Handler via api options', async test => {
  process.argv = [
    'node',
    'index.js',
    'server',
    '--api'
  ]
  const Index = Proxyquire('../../src/index', {
    './server': SetupStub,
    '@mojaloop/central-services-shared': SharedStub
  })
  await Index
  test.true(SharedStub.Util.startingProcess.calledOnce)
  const [startFn, stopFn] = SharedStub.Util.startingProcess.firstCall.args
  test.is(stopFn, SetupStub.stop)
  await startFn()
  test.true(SetupStub.initialize.calledOnceWithExactly(Config.PORT))
})

Test('Commander should start default Handler via default', async test => {
  process.argv = [
    'node',
    'index.js',
    'server'
  ]
  const Index = Proxyquire('../../src/index', {
    './server': SetupStub,
    '@mojaloop/central-services-shared': SharedStub
  })
  await Index
  test.true(SharedStub.Util.startingProcess.calledOnce)
  const [startFn, stopFn] = SharedStub.Util.startingProcess.firstCall.args
  test.is(stopFn, SetupStub.stop)
  await startFn()
  test.true(SetupStub.initialize.calledOnceWithExactly(4002))
})

Test('Commander should exit with invalid arg', async test => {
  // stub process.exit
  sandbox.stub(process, 'exit')

  const argv = [
    'node',
    'index.js'
  ]
  process.argv = argv
  const Index = Proxyquire('../../src/index', {
    './server': SetupStub,
    '@mojaloop/central-services-shared': SharedStub
  })

  test.pass(await Index)
  test.falsy(SharedStub.Util.startingProcess.called)
  test.falsy(SetupStub.initialize.called)
  test.pass(process.exit.called)
})

Test('Commander should exit with no args', async test => {
  // stub process.exit
  sandbox.stub(process, 'exit')

  const argv = []
  process.argv = argv
  const Index = Proxyquire('../../src/index', {
    './server': SetupStub,
    '@mojaloop/central-services-shared': SharedStub
  })

  test.pass(await Index)
  test.falsy(SharedStub.Util.startingProcess.called)
  test.falsy(SetupStub.initialize.called)
  test.pass(process.exit.called)
})
