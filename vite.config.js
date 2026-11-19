import { Buffer } from 'node:buffer'
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const paragraphsPath = fileURLToPath(
  new URL('./src/datasets/paragraphs.json', import.meta.url),
)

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

      if (req.method !== 'POST' && req.method !== 'PUT') {
        res.statusCode = 405
        res.setHeader('Allow', 'GET, POST, PUT')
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

        const paragraphs = JSON.parse(await readFile(paragraphsPath, 'utf8'))
        if (!Array.isArray(paragraphs)) {
          throw new Error('Paragraph data must be a JSON array.')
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
  plugins: [react(), paragraphsApi],
})
