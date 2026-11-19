import { Buffer } from 'node:buffer'
import { randomUUID } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const paragraphsPath = fileURLToPath(
  new URL('./src/datasets/paragraphs.json', import.meta.url),
)
const datasetsPath = fileURLToPath(
  new URL('./src/datasets/forms.json', import.meta.url),
)
const datasetCategories = new Set([
  'Corporate',
  'Subsidiary',
  'Regional',
  'Local Office',
])

function isValidDataset(payload) {
  return (
    payload &&
    typeof payload === 'object' &&
    !Array.isArray(payload) &&
    typeof payload.name === 'string' &&
    payload.name.trim().length > 0 &&
    payload.name.trim().length <= 120 &&
    datasetCategories.has(payload.category) &&
    Array.isArray(payload.paragraphs) &&
    payload.paragraphs.length > 0 &&
    payload.paragraphs.every(
      (paragraph) =>
        paragraph &&
        typeof paragraph === 'object' &&
        typeof paragraph.id === 'string' &&
        typeof paragraph.title === 'string' &&
        typeof paragraph.paragraph === 'string' &&
        Array.isArray(paragraph.inputFields) &&
        paragraph.inputFields.length > 0 &&
        typeof paragraph.groupName === 'string',
    )
  )
}

const datasetsApi = {
  name: 'datasets-api',
  configureServer(server) {
    server.middlewares.use('/api/datasets', async (req, res) => {
      if (req.method === 'GET') {
        try {
          const datasets = JSON.parse(await readFile(datasetsPath, 'utf8'))
          if (!Array.isArray(datasets)) {
            throw new Error('Dataset data must be a JSON array.')
          }

          res.statusCode = 200
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify(datasets))
        } catch (error) {
          res.statusCode = 500
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ error: 'Unable to load form datasets.' }))
          server.config.logger.error(error)
        }
        return
      }

      if (
        req.method !== 'POST' &&
        req.method !== 'PUT' &&
        req.method !== 'DELETE'
      ) {
        res.statusCode = 405
        res.setHeader('Allow', 'GET, POST, PUT, DELETE')
        res.end()
        return
      }

      try {
        const chunks = []
        for await (const chunk of req) {
          chunks.push(chunk)
        }

        const payload = JSON.parse(Buffer.concat(chunks).toString())
        if (req.method === 'DELETE') {
          if (!payload || typeof payload.id !== 'string') {
            res.statusCode = 400
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ error: 'Provide a form dataset ID.' }))
            return
          }

          const datasets = JSON.parse(await readFile(datasetsPath, 'utf8'))
          if (!Array.isArray(datasets)) {
            throw new Error('Dataset data must be a JSON array.')
          }
          const datasetIndex = datasets.findIndex(
            (dataset) => dataset.id === payload.id,
          )
          if (datasetIndex === -1) {
            res.statusCode = 404
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ error: 'Form dataset not found.' }))
            return
          }

          datasets.splice(datasetIndex, 1)
          await writeFile(datasetsPath, `${JSON.stringify(datasets, null, 2)}\n`)
          res.statusCode = 200
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ success: true }))
          return
        }

        if (
          !isValidDataset(payload) ||
          (req.method === 'PUT' && typeof payload.id !== 'string')
        ) {
          res.statusCode = 400
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({
            error: 'Provide a valid category, dataset name, and configured paragraph.',
          }))
          return
        }

        const datasets = JSON.parse(await readFile(datasetsPath, 'utf8'))
        if (!Array.isArray(datasets)) {
          throw new Error('Dataset data must be a JSON array.')
        }

        const existingIndex =
          req.method === 'PUT'
            ? datasets.findIndex((dataset) => dataset.id === payload.id)
            : -1
        if (req.method === 'PUT' && existingIndex === -1) {
          res.statusCode = 404
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ error: 'Form dataset not found.' }))
          return
        }

        const existingDataset =
          existingIndex === -1 ? null : datasets[existingIndex]
        const dataset = {
          id: existingDataset?.id ?? randomUUID(),
          name: payload.name.trim(),
          category: payload.category,
          createdAt: existingDataset?.createdAt ?? new Date().toISOString(),
          ...(existingDataset && { updatedAt: new Date().toISOString() }),
          paragraphs: payload.paragraphs.map((paragraph, order) => ({
            ...paragraph,
            groupName: paragraph.groupName.trim(),
            order,
          })),
        }
        if (existingIndex === -1) {
          datasets.push(dataset)
        } else {
          datasets[existingIndex] = dataset
        }
        await writeFile(datasetsPath, `${JSON.stringify(datasets, null, 2)}\n`)

        res.statusCode = existingIndex === -1 ? 201 : 200
        res.setHeader('Content-Type', 'application/json')
        res.end(JSON.stringify(dataset))
      } catch (error) {
        const isInvalidJson = error instanceof SyntaxError
        res.statusCode = isInvalidJson ? 400 : 500
        res.setHeader('Content-Type', 'application/json')
        res.end(JSON.stringify({
          error: isInvalidJson
            ? 'Invalid JSON in request or dataset data.'
            : 'Unable to create form dataset.',
        }))
        if (!isInvalidJson) {
          server.config.logger.error(error)
        }
      }
    })
  },
}

const paragraphsApi = {
  name: 'paragraphs-api',
  configureServer(server) {
    server.middlewares.use('/api/paragraphs', async (req, res) => {
      if (req.method === 'GET') {
        try {
          const paragraphs = JSON.parse(await readFile(paragraphsPath, 'utf8'))
          if (!Array.isArray(paragraphs)) {
            throw new Error('Paragraph data must be a JSON array.')
          }

          res.statusCode = 200
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify(paragraphs))
        } catch (error) {
          res.statusCode = 500
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ error: 'Unable to load paragraphs.' }))
          server.config.logger.error(error)
        }
        return
      }

      if (
        req.method !== 'POST' &&
        req.method !== 'PUT' &&
        req.method !== 'DELETE'
      ) {
        res.statusCode = 405
        res.setHeader('Allow', 'GET, POST, PUT, DELETE')
        res.end()
        return
      }

      try {
        const chunks = []
        for await (const chunk of req) {
          chunks.push(chunk)
        }

        const paragraph = JSON.parse(Buffer.concat(chunks).toString())
        if (!paragraph || typeof paragraph !== 'object' || Array.isArray(paragraph)) {
          res.statusCode = 400
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ error: 'Request body must be a paragraph object.' }))
          return
        }
        if (
          req.method === 'DELETE' &&
          (typeof paragraph.id !== 'string' || paragraph.id.length === 0)
        ) {
          res.statusCode = 400
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ error: 'Provide a paragraph ID.' }))
          return
        }

        const paragraphs = JSON.parse(await readFile(paragraphsPath, 'utf8'))
        if (!Array.isArray(paragraphs)) {
          throw new Error('Paragraph data must be a JSON array.')
        }

        if (req.method === 'DELETE') {
          const paragraphIndex = paragraphs.findIndex(
            (existing) => existing.id === paragraph.id,
          )
          if (paragraphIndex === -1) {
            res.statusCode = 404
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ error: 'Paragraph not found.' }))
            return
          }

          paragraphs.splice(paragraphIndex, 1)
          await writeFile(
            paragraphsPath,
            `${JSON.stringify(paragraphs, null, 2)}\n`,
          )
          res.statusCode = 200
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ success: true }))
          return
        }

        if (req.method === 'POST') {
          const duplicateId = paragraph.id && paragraphs.some(
            (existing) => existing.id === paragraph.id,
          )
          const duplicateTitle = paragraph.title && paragraphs.some(
            (existing) => existing.title === paragraph.title,
          )
          if (duplicateId || duplicateTitle) {
            const duplicates = [
              duplicateId && 'ID',
              duplicateTitle && 'title',
            ].filter(Boolean)
            res.statusCode = 409
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({
              error: `A paragraph with this ${duplicates.join(' and ')} already exists.`,
            }))
            return
          }

          paragraphs.push(paragraph)
        } else {
          const paragraphIndex = paragraphs.findIndex(
            (existing) => existing.id === paragraph.id,
          )
          if (paragraphIndex === -1) {
            res.statusCode = 404
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ error: 'Paragraph not found.' }))
            return
          }
          paragraphs[paragraphIndex] = paragraph
        }
        await writeFile(paragraphsPath, `${JSON.stringify(paragraphs, null, 2)}\n`)

        res.statusCode = req.method === 'POST' ? 201 : 200
        res.setHeader('Content-Type', 'application/json')
        res.end(JSON.stringify({ success: true }))
      } catch (error) {
        const isInvalidJson = error instanceof SyntaxError
        res.statusCode = isInvalidJson ? 400 : 500
        res.setHeader('Content-Type', 'application/json')
        res.end(JSON.stringify({
          error: isInvalidJson ? 'Invalid JSON in request or paragraph data.' : 'Unable to save paragraph.',
        }))
        if (!isInvalidJson) {
          server.config.logger.error(error)
        }
      }
    })
  },
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), paragraphsApi, datasetsApi],
})
