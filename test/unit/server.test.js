/*****
 License
 --------------
 Copyright © 2020-2026 Mojaloop Foundation
 The Mojaloop files are made available by the Mojaloop Foundation under the Apache License, Version 2.0 (the "License") and you may not use these files except in compliance with the License. You may obtain a copy of the License at

 http://www.apache.org/licenses/LICENSE-2.0

 Unless required by applicable law or agreed to in writing, the Mojaloop files are distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied. See the License for the specific language governing permissions and limitations under the License.

 Contributors
 --------------
 This is the official list of the Mojaloop project contributors for this file.
 Names of the original copyright holders (individuals or organizations)
 should be listed with a '*' in the first column. People who have
 contributed from an organization can be listed under the organization
 that actually holds the copyright for their contributions (see the
 Mojaloop Foundation for an example). Those individuals should have
 their names indented and be marked with a '-'. Email address can be added
 optionally within square brackets <email>.

 * Mojaloop Foundation
 - Juan Correa <code@juancorrea.io>

 * Georgi Georgiev <georgi.georgiev@modusbox.com>
 * Valentin Genev <valentin.genev@modusbox.com>
 --------------
 ******/

'use strict'

const setupTest = require('ava').default
const Sinon = require('sinon')
const Logger = require('@mojaloop/central-services-logger')
const eventSDK = require('@mojaloop/event-sdk')
const eventHandler = require('../../src/domain/event/handler')
const KafkaProducer = require('../../src/lib/kafka/producer')
const ProxyHelper = require('../util/proxyHelper')

let sandbox
let HapiStub
let ServerStub
let ServerFullProxy
let ServerProxy

const TEMP_LOG_ENABLED = process.env.LOG_ENABLED

setupTest.serial.beforeEach(() => {
  try {
    process.env.LOG_ENABLED = 'true'

    sandbox = Sinon.createSandbox()

    ServerFullProxy = ProxyHelper.createServerFullProxy(sandbox)
    HapiStub = ServerFullProxy.HapiStub
    ServerStub = ServerFullProxy.ServerStub
    ServerProxy = ServerFullProxy.ServerProxy
  } catch (err) {
    Logger.isErrorEnabled && Logger.error(`beforeEach failed with error - ${JSON.stringify(err, null, 2)}`)
  }
})

setupTest.serial.afterEach(() => {
  try {
    sandbox.restore()
    process.env.LOG_ENABLED = TEMP_LOG_ENABLED
    sandbox = null
    HapiStub = null
    ServerStub = null
    ServerFullProxy = null
    ServerProxy = null
  } catch (err) {
    Logger.isErrorEnabled && Logger.error(`afterEach failed with error - ${JSON.stringify(err, null, 2)}`)
  }
})

setupTest.serial('initialize ', async test => {
  try {
    const { server, grpcServer } = await ServerProxy.initialize()
    test.assert(server, 'return server object')
    test.assert(HapiStub.Server.called, 'Hapi.Server called once')
    test.assert(grpcServer, 'return grpcServer')
    // test.assert(serverStub.start.calledOnce, 'server.start called once')
    // test.assert(serverStub.plugins.openapi.setHost.calledOnce, 'server.plugins.openapi.setHost called once')
  } catch (err) {
    Logger.isErrorEnabled && Logger.error(`init failed with error - ${JSON.stringify(err, null, 2)}`)
    test.fail()
  }
})

setupTest.serial('initialize grpc server ', async test => {
  const eventHandlerStub = sandbox.stub(eventHandler, 'logEvent')
  try {
    const { server, grpcServer } = await ServerProxy.initialize()

    grpcServer.emit(eventSDK.EVENT_RECEIVED, {
      metadata: {
        trace: {
          spanId: 'test',
          traceId: 'test',
          tags: {
            transactionAction: 'test',
            transactionType: 'test',
            tracestate: 'test'
          }
        }
      }
    })
    // test.assert(eventHandlerStub.calledOnce, 'return server object')
    grpcServer.emit('error')
    test.assert(server, 'return server object')
    // test.assert(HapiStub.Server.called, 'Hapi.Server called once')
    test.assert(grpcServer, 'return grpcServer')
  } catch (err) {
    Logger.isErrorEnabled && Logger.error(`init failed with error - ${JSON.stringify(err, null, 2)}`)
    test.fail()
  }
  eventHandlerStub.restore()
})

setupTest.serial('initialize grpc server without tracestate', async test => {
  const eventHandlerStub = sandbox.stub(eventHandler, 'logEvent')
  try {
    const { server, grpcServer } = await ServerProxy.initialize()

    grpcServer.emit(eventSDK.EVENT_RECEIVED, {
      metadata: {
        trace: {
          spanId: 'test',
          traceId: 'test',
          tags: {
            transactionAction: 'test',
            transactionType: 'test'
          }
        }
      }
    })
    // test.assert(eventHandlerStub.calledOnce, 'return server object')
    grpcServer.emit('error')
    test.assert(server, 'return server object')
    // test.assert(HapiStub.Server.called, 'Hapi.Server called once')
    test.assert(grpcServer, 'return grpcServer')
  } catch (err) {
    Logger.isErrorEnabled && Logger.error(`init failed with error - ${JSON.stringify(err, null, 2)}`)
    test.fail()
  }
  eventHandlerStub.restore()
})

setupTest.serial('initialize grpc server with missing transactionType tag', async test => {
  const eventHandlerStub = sandbox.stub(eventHandler, 'logEvent')
  try {
    const { server, grpcServer } = await ServerProxy.initialize()

    grpcServer.emit(eventSDK.EVENT_RECEIVED, {
      metadata: {
        trace: {
          spanId: 'test',
          traceId: 'test',
          tags: {
            transactionAction: 'test',
            tracestate: 'test'
          }
        }
      }
    })
    // test.assert(eventHandlerStub.calledOnce, 'return server object')
    grpcServer.emit('error')
    test.assert(server, 'return server object')
    // test.assert(HapiStub.Server.called, 'Hapi.Server called once')
    test.assert(grpcServer, 'return grpcServer')
  } catch (err) {
    Logger.isErrorEnabled && Logger.error(`init failed with error - ${JSON.stringify(err, null, 2)}`)
    test.fail()
  }
  eventHandlerStub.restore()
})

setupTest.serial('initialize grpc server with missing transactionAction tag', async test => {
  const eventHandlerStub = sandbox.stub(eventHandler, 'logEvent')
  try {
    const { server, grpcServer } = await ServerProxy.initialize()

    grpcServer.emit(eventSDK.EVENT_RECEIVED, {
      metadata: {
        trace: {
          spanId: 'test',
          traceId: 'test',
          tags: {
            transactionType: 'test',
            tracestate: 'test'
          }
        }
      }
    })
    // test.assert(eventHandlerStub.calledOnce, 'return server object')
    grpcServer.emit('error')
    test.assert(server, 'return server object')
    // test.assert(HapiStub.Server.called, 'Hapi.Server called once')
    test.assert(grpcServer, 'return grpcServer')
  } catch (err) {
    Logger.isErrorEnabled && Logger.error(`init failed with error - ${JSON.stringify(err, null, 2)}`)
    test.fail()
  }
  eventHandlerStub.restore()
})

setupTest.serial('initialize grpc server with missing spanId', async test => {
  const eventHandlerStub = sandbox.stub(eventHandler, 'logEvent')
  try {
    const { server, grpcServer } = await ServerProxy.initialize()

    grpcServer.emit(eventSDK.EVENT_RECEIVED, {
      metadata: {
        trace: {
          traceId: 'test',
          tags: {
            transactionType: 'test',
            transactionAction: 'test',
            tracestate: 'test'
          }
        }
      }
    })
    // test.assert(eventHandlerStub.calledOnce, 'return server object')
    grpcServer.emit('error')
    test.assert(server, 'return server object')
    // test.assert(HapiStub.Server.called, 'Hapi.Server called once')
    test.assert(grpcServer, 'return grpcServer')
  } catch (err) {
    Logger.isErrorEnabled && Logger.error(`init failed with error - ${JSON.stringify(err, null, 2)}`)
    test.fail()
  }
  eventHandlerStub.restore()
})

setupTest.serial('initialize grpc server with missing traceId', async test => {
  const eventHandlerStub = sandbox.stub(eventHandler, 'logEvent')
  try {
    const { server, grpcServer } = await ServerProxy.initialize()

    grpcServer.emit(eventSDK.EVENT_RECEIVED, {
      metadata: {
        trace: {
          spanId: 'test',
          tags: {
            transactionType: 'test',
            transactionAction: 'test',
            tracestate: 'test'
          }
        }
      }
    })
    // test.assert(eventHandlerStub.calledOnce, 'return server object')
    grpcServer.emit('error')
    test.assert(server, 'return server object')
    // test.assert(HapiStub.Server.called, 'Hapi.Server called once')
    test.assert(grpcServer, 'return grpcServer')
  } catch (err) {
    Logger.isErrorEnabled && Logger.error(`init failed with error - ${JSON.stringify(err, null, 2)}`)
    test.fail()
  }
  eventHandlerStub.restore()
})

setupTest.serial('initialize grpc server with missing trace', async test => {
  const eventHandlerStub = sandbox.stub(eventHandler, 'logEvent')
  try {
    const { server, grpcServer } = await ServerProxy.initialize()

    grpcServer.emit(eventSDK.EVENT_RECEIVED, {
      metadata: {
        event: {
          test: 'test'
        }
      }
    })
    // test.assert(eventHandlerStub.calledOnce, 'return server object')
    grpcServer.emit('error')
    test.assert(server, 'return server object')
    // test.assert(HapiStub.Server.called, 'Hapi.Server called once')
    test.assert(grpcServer, 'return grpcServer')
  } catch (err) {
    Logger.isErrorEnabled && Logger.error(`init failed with error - ${JSON.stringify(err, null, 2)}`)
    test.fail()
  }
  eventHandlerStub.restore()
})

setupTest.serial('initialize grpc server without metadata', async test => {
  const eventHandlerStub = sandbox.stub(eventHandler, 'logEvent')
  try {
    const { server, grpcServer } = await ServerProxy.initialize()

    grpcServer.emit(eventSDK.EVENT_RECEIVED, {
      content: {
        trace: {
          spanId: 'test',
          traceId: 'test',
          tags: {
            transactionAction: 'test',
            transactionType: 'test',
            tracestate: 'test'
          }
        }
      }
    })
    // test.assert(eventHandlerStub.calledOnce, 'return server object')
    grpcServer.emit('error')
    test.assert(server, 'return server object')
    // test.assert(HapiStub.Server.called, 'Hapi.Server called once')
    test.assert(grpcServer, 'return grpcServer')
  } catch (err) {
    Logger.isErrorEnabled && Logger.error(`init failed with error - ${JSON.stringify(err, null, 2)}`)
    test.fail()
  }
  eventHandlerStub.restore()
})

setupTest.serial('initialize grpc server with service and trancastionId', async test => {
  const eventHandlerStub = sandbox.stub(eventHandler, 'logEvent')
  try {
    const { server, grpcServer } = await ServerProxy.initialize()

    grpcServer.emit(eventSDK.EVENT_RECEIVED, {
      metadata: {
        trace: {
          service: 'test-service',
          spanId: 'test',
          traceId: 'test',
          tags: {
            trancastionId: 'test-transaction-id',
            transactionId: 'test-transaction-id',
            transactionAction: 'test',
            transactionType: 'test',
            tracestate: 'test'
          }
        }
      }
    })
    grpcServer.emit('error')
    test.assert(server, 'return server object')
    test.assert(grpcServer, 'return grpcServer')
  } catch (err) {
    Logger.isErrorEnabled && Logger.error(`init failed with error - ${JSON.stringify(err, null, 2)}`)
    test.fail()
  }
  eventHandlerStub.restore()
})

// event-sdk does not await the EVENT_RECEIVED listener, so a failure in it must be logged, not left as an unhandled
// rejection: under central-services-logger 12 and Util.startingProcess that would stop the service.
const emitAndCollectUnhandled = async (grpcServer, eventMessage) => {
  const unhandled = []
  const onUnhandled = (reason) => unhandled.push(reason)
  process.on('unhandledRejection', onUnhandled)
  try {
    grpcServer.emit(eventSDK.EVENT_RECEIVED, eventMessage)
    await new Promise(resolve => setImmediate(resolve))
    await new Promise(resolve => setImmediate(resolve))
  } finally {
    process.off('unhandledRejection', onUnhandled)
  }
  return unhandled
}

setupTest.serial('grpc event: a Kafka produce failure is logged and does not escape as an unhandled rejection', async test => {
  const kafkaError = new Error('Local: Broker transport failure')
  const logEventStub = sandbox.stub(eventHandler, 'logEvent').rejects(kafkaError)
  const errorSpy = sandbox.spy(Logger, 'error')
  const { grpcServer } = await ServerProxy.initialize()
  const eventMessage = { id: 'event-1', metadata: { trace: { traceId: 'trace-1', spanId: 'span-1', tags: {} } } }

  test.deepEqual(await emitAndCollectUnhandled(grpcServer, eventMessage), [])
  test.true(logEventStub.calledOnceWithExactly(eventMessage))
  test.true(errorSpy.calledWith(
    'Event Sidecar: failed to send the gRPC event event-1 to Kafka (traceId: trace-1)', kafkaError
  ))
  await test.notThrowsAsync(grpcServer.listeners(eventSDK.EVENT_RECEIVED)[0](eventMessage), 'the listener resolves')
})

setupTest.serial('grpc event: an error before the Kafka call is logged and does not escape as an unhandled rejection', async test => {
  const logEventStub = sandbox.stub(eventHandler, 'logEvent').resolves(true)
  const errorSpy = sandbox.spy(Logger, 'error')
  const { grpcServer } = await ServerProxy.initialize()
  // with LOG_ENABLED, a trace without tags throws while building the log line
  const eventMessage = { id: 'event-2', metadata: { trace: { traceId: 'trace-2', spanId: 'span-2' } } }

  test.deepEqual(await emitAndCollectUnhandled(grpcServer, eventMessage), [])
  test.false(logEventStub.called)
  test.true(errorSpy.calledWith(
    'Event Sidecar: failed to send the gRPC event event-2 to Kafka (traceId: trace-2)', Sinon.match.instanceOf(TypeError)
  ))
})

setupTest.serial('stop closes the HTTP server, the gRPC server and the Kafka producers once', async test => {
  const disconnectStub = sandbox.stub(KafkaProducer, 'disconnect').resolves()
  const { grpcServer } = await ServerProxy.initialize()
  const tryShutdownSpy = sandbox.spy(grpcServer.server, 'tryShutdown')

  await ServerProxy.stop()
  test.true(ServerStub.stop.calledOnceWithExactly({ timeout: 3000 }))
  test.true(tryShutdownSpy.calledOnce)
  test.true(disconnectStub.calledOnce)
  test.true(ServerStub.stop.calledBefore(tryShutdownSpy))
  test.true(tryShutdownSpy.calledBefore(disconnectStub))

  await ServerProxy.stop()
  test.true(ServerStub.stop.calledOnce, 'HTTP server is not stopped twice')
  test.true(tryShutdownSpy.calledOnce, 'gRPC server is not stopped twice')
})

setupTest.serial('stop after a failed start closes the gRPC server that was started', async test => {
  const disconnectStub = sandbox.stub(KafkaProducer, 'disconnect').resolves()
  ServerStub.start.rejects(new Error('listen EADDRINUSE'))

  await test.throwsAsync(() => ServerProxy.initialize(), { message: 'listen EADDRINUSE' })
  await ServerProxy.stop()
  test.false(ServerStub.stop.called, 'the HTTP server never started')
  test.true(disconnectStub.calledOnce)
})

setupTest.serial('stop reports a Kafka producer disconnect failure as an AggregateError', async test => {
  const disconnectError = new Error('disconnect failed')
  sandbox.stub(KafkaProducer, 'disconnect').rejects(disconnectError)
  await ServerProxy.initialize()

  const err = await test.throwsAsync(() => ServerProxy.stop(), { instanceOf: AggregateError, message: 'stop failed' })
  test.deepEqual(err.errors, [disconnectError])
})

setupTest.serial('stop runs every step when earlier ones fail and throws the failures together', async test => {
  const httpError = new Error('http stop failed')
  const grpcError = new Error('grpc stop failed')
  const disconnectStub = sandbox.stub(KafkaProducer, 'disconnect').resolves()
  ServerStub.stop.rejects(httpError)
  const { grpcServer } = await ServerProxy.initialize()
  sandbox.stub(grpcServer.server, 'tryShutdown').throws(grpcError)

  const err = await test.throwsAsync(() => ServerProxy.stop(), { instanceOf: AggregateError, message: 'stop failed' })
  test.deepEqual(err.errors, [httpError, grpcError])
  test.true(ServerStub.stop.calledOnce)
  test.true(grpcServer.server.tryShutdown.calledOnce)
  test.true(disconnectStub.calledOnce, 'the Kafka producers are still disconnected')

  await ServerProxy.stop()
  test.true(ServerStub.stop.calledOnce, 'a second stop does not retry the HTTP server')
  test.true(grpcServer.server.tryShutdown.calledOnce, 'a second stop does not retry the gRPC server')
})

setupTest.serial('stopRPCServer waits for tryShutdown', async test => {
  const grpcServer = {
    server: {
      tryShutdown: sandbox.stub().yields(),
      forceShutdown: sandbox.stub()
    }
  }
  await ServerProxy.stopRPCServer(grpcServer, 1000)
  test.true(grpcServer.server.tryShutdown.calledOnce)
  test.false(grpcServer.server.forceShutdown.called)
})

setupTest.serial('stopRPCServer forces the shutdown when in-flight calls do not finish in time', async test => {
  const grpcServer = {
    server: {
      tryShutdown: sandbox.stub(),
      forceShutdown: sandbox.stub()
    }
  }
  await ServerProxy.stopRPCServer(grpcServer, 10)
  test.true(grpcServer.server.forceShutdown.calledOnce)
})
