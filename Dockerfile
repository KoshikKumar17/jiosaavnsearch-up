# Works for Docker, Koyeb, Railway, Render (Docker), Fly.io, your own VPS...
# There is nothing to install: the project has no dependencies.
FROM node:22-alpine

WORKDIR /app
COPY package.json server.js ./
COPY src ./src

ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000

USER node

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s \
  CMD node -e "fetch('http://localhost:'+process.env.PORT+'/').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server.js"]
