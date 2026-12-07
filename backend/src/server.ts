import { buildApp } from './app.js'
import { config } from './config.js'
import { createDb } from './db/index.js'
import { finishDueGiveaways } from './giveaways/finish.js'
import { publishPendingResults } from './giveaways/results.js'
import { createBotResultsPoster } from './telegram/bot-api.js'

const FINISH_CHECK_INTERVAL_MS = 30_000

const db = createDb(config.databaseUrl)
const postResults = createBotResultsPoster(config.telegramBotToken)
const app = buildApp({
  db,
  telegramBotToken: config.telegramBotToken,
  corsOrigin: config.corsOrigin,
  frontendUrl: config.frontendUrl,
  twitch: config.twitch,
  miniAppLink: config.miniAppLink,
  postResults,
})

// Ends giveaways whose deadline has passed, draws their winners, and posts any results that are still missing
setInterval(() => {
  finishDueGiveaways(db)
    .then(() => publishPendingResults(db, postResults, (error) => app.log.error(error), config.miniAppLink))
    .catch((error: unknown) => app.log.error(error))
}, FINISH_CHECK_INTERVAL_MS)

app.listen({ port: config.port, host: '0.0.0.0' }).catch((error: unknown) => {
  app.log.error(error)
  process.exit(1)
})
