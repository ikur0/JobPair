import sql from 'mssql'
import { config } from './config.js'

let poolPromise

export function getPool() {
  if (!poolPromise) {
    poolPromise = new sql.ConnectionPool(config.database)
      .connect()
      .catch((error) => {
        poolPromise = undefined
        throw error
      })
  }
  return poolPromise
}

export { sql }
