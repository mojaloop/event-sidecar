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

 * ModusBox
 - Rajiv Mothilal <rajiv.mothilal@modusbox.com>
 --------------
 ******/

'use strict'

const Hapi = require('@hapi/hapi')
const Path = require('path')
const Config = require('./lib/config.js')
const Logger = require('@mojaloop/central-services-logger')
const Plugins = require('./plugins')
const RequestLogger = require('./lib/requestLogger')
const OpenapiBackend = require('./lib/openapiBackend')
const HealthHandler = require('./handlers/health')
const EventHandler = require('./handlers/event')
const eventSDK = require('@mojaloop/event-sdk')
const eventHandler = require('./domain/event/handler')
const KafkaProducer = require('./lib/kafka/producer')

const openAPIOptions = {
  api: Path.resolve(__dirname, './interface/swagger.json'),
  handlers: {
    GetHealth: HealthHandler.get,
    PostEvent: EventHandler.post,
    validationFail: OpenapiBackend.validationFail,
    notFound: OpenapiBackend.notFound,
    methodNotAllowed: OpenapiBackend.methodNotAllowed
  }
}

const LOG_ENABLED = !!process.env.LOG_ENABLED | false

// Each server gets this long to finish in-flight requests on stop. Both together stay well inside the 10 s that
// Util.startingProcess allows a stop after a crash, leaving room for the Kafka producers to flush.
const STOP_TIMEOUT_MS = 3000

// What initialize() has started, so stop() can close it, including after a start that failed half-way.
let apiServer = null
let rpcServer = null

/**
 * @function createServer
 *
 * @description Create HTTP Server
 *
 * @param {number} port Port to register the Server against
 * @returns {Promise<Server>} Returns the Server object
 */
const createServer = async (port) => {
  const server = await new Hapi.Server({
    port
  })
  const api = await OpenapiBackend.initialise(openAPIOptions.api, openAPIOptions.handlers)
  await Plugins.registerPlugins(server)
  server.route({
    method: '*',
    path: '/{path*}',
    handler: (req, h) => api.handleRequest(
      {
        method: req.method,
        path: req.path,
        body: req.payload,
        query: req.query,
        headers: req.headers
      },
      req,
      h
    )
  })
  await server.ext([
    {
      type: 'onPreHandler',
      method: (request, h) => {
        RequestLogger.logResponse(request)
        return h.continue
      }
    },
    {
      type: 'onPreResponse',
      method: (request, h) => {
        if (!request.response.isBoom) {
          RequestLogger.logResponse(request.response)
        } else {
          const error = request.response
          error.message = {
            errorInformation: {
              errorCode: error.statusCode,
              errorDescription: error.message,
              extensionList: [{
                key: '',
                value: ''
              }]
            }
          }
          error.reformat()
        }
        return h.continue
      }
    }
  ])
  await server.start()
  return server
}

/**
 * @function createRPCServer
 *
 * @description Create gRPC Server
 *
 * @param {string} [grpcHost] Optional gRPC host (defaults to config value)
 * @param {number} [grpcPort] Optional gRPC port (defaults to config value)
 * @returns {Promise<Server>} Returns the Server object
 */
const createRPCServer = async (grpcHost = Config.EVENT_LOGGER_GRPC_HOST, grpcPort = Config.EVENT_LOGGER_GRPC_PORT) => {
  const grpcServer = new eventSDK.EventLoggingServiceServer(grpcHost, grpcPort)
  Logger.isInfoEnabled && Logger.info(`GRPC Server started at host: ${grpcServer.host}, port: ${grpcServer.port}`)
  // event-sdk emits this without awaiting the listener and has already answered the gRPC call 'accepted', so a
  // failure here (e.g. Kafka unreachable) would be an unhandled rejection, which now stops the process. Log it instead.
  grpcServer.on(eventSDK.EVENT_RECEIVED, async (eventMessage) => {
    try {
      Logger.isDebugEnabled && Logger.debug('Received eventMessage:', JSON.stringify(eventMessage, null, 2))
      if (!eventMessage.metadata && eventMessage.content && eventMessage.content.trace && eventMessage.content) {
        eventMessage.metadata = eventMessage.content
      }
      if (LOG_ENABLED) {
        let logOutput = 'Received Event :: '
        if (eventMessage.metadata && eventMessage.metadata.trace && eventMessage.metadata.trace.service) {
          logOutput += `service: ${eventMessage.metadata.trace.service} :: `
        } if (eventMessage.metadata && eventMessage.metadata.trace && eventMessage.metadata.trace.tags) {
          if (eventMessage.metadata.trace.tags.trancastionId) {
            logOutput += `trancastionId: ${eventMessage.metadata.trace.tags.transactionId} :: `
          }
          if (eventMessage.metadata.trace.tags.transactionType) {
            logOutput += `type: ${eventMessage.metadata.trace.tags.transactionType} :: `
          }
          if (eventMessage.metadata.trace.tags.transactionAction) {
            logOutput += `action: ${eventMessage.metadata.trace.tags.transactionAction} `
          }
        } if (eventMessage.metadata && eventMessage.metadata.trace) {
          if (eventMessage.metadata.trace.traceId) {
            logOutput += `*** Span :: traceId: ${eventMessage.metadata.trace.traceId} :: `
          } if (eventMessage.metadata.trace.spanId) {
            logOutput += `spanId: ${eventMessage.metadata.trace.spanId} :: `
          } if (eventMessage.metadata.trace.tags.tracestate) {
            logOutput += `tracestate: ${eventMessage.metadata.trace.tags.tracestate}`
          }
        }
        Logger.isInfoEnabled && Logger.info(logOutput)
      }
      await eventHandler.logEvent(eventMessage)
    } catch (err) {
      Logger.isErrorEnabled && Logger.error(`Event Sidecar: failed to send the gRPC event ${eventMessage?.id} to Kafka (traceId: ${eventMessage?.metadata?.trace?.traceId})`, err)
    }
  })
  grpcServer.on('error', async (error) => {
    Logger.isErrorEnabled && Logger.error('grpcServer.onError - error: ', JSON.stringify(error, null, 2))
  })
  grpcServer.start()
  return grpcServer
}

const initialize = async (port = Config.PORT, grpcHost = Config.EVENT_LOGGER_GRPC_HOST, grpcPort = Config.EVENT_LOGGER_GRPC_PORT) => {
  rpcServer = await createRPCServer(grpcHost, grpcPort)
  apiServer = await createServer(port)
  Logger.isInfoEnabled && Logger.info(`Server running on ${apiServer.info.host}:${apiServer.info.port}`)
  return {
    server: apiServer,
    grpcServer: rpcServer
  }
}

/**
 * @function stopRPCServer
 *
 * @description Stops the gRPC server, letting in-flight calls finish for up to timeoutMs before forcing it down
 *
 * @param {EventLoggingServiceServer} grpcServer The server returned by createRPCServer
 * @param {number} timeoutMs How long to wait for in-flight calls
 * @returns {Promise<void>} Settles once the gRPC server has shut down
 */
const stopRPCServer = (grpcServer, timeoutMs = STOP_TIMEOUT_MS) => new Promise((resolve, reject) => {
  const timer = setTimeout(() => {
    Logger.isWarnEnabled && Logger.warn(`gRPC server did not shut down within ${timeoutMs} ms, forcing it`)
    grpcServer.server.forceShutdown()
    resolve()
  }, timeoutMs)
  try {
    grpcServer.server.tryShutdown(() => {
      clearTimeout(timer)
      resolve()
    })
  } catch (err) {
    clearTimeout(timer)
    reject(err)
  }
})

/**
 * @function stop
 *
 * @description Closes what initialize() opened, in this order: the HTTP server, then the gRPC server, so no new
 * events arrive, then the Kafka producers, which flush what is still queued. Every step runs even if an earlier one
 * fails; the failures are thrown together at the end as an AggregateError. Safe to call more than once and after a
 * failed start.
 *
 * @returns {Promise<void>} Settles once everything is closed
 * @throws {AggregateError} 'stop failed', with one error per failed step
 */
const stop = async () => {
  const steps = [
    () => {
      const server = apiServer
      apiServer = null
      return server?.stop({ timeout: STOP_TIMEOUT_MS })
    },
    () => {
      const grpcServer = rpcServer
      rpcServer = null
      return grpcServer && stopRPCServer(grpcServer)
    },
    () => KafkaProducer.disconnect()
  ]
  const failures = []
  for (const step of steps) {
    try {
      await step()
    } catch (err) {
      failures.push(err)
    }
  }
  if (failures.length) throw new AggregateError(failures, 'stop failed')
}

module.exports = {
  createServer,
  initialize,
  stop,
  stopRPCServer
}
