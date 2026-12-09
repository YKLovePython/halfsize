# Container image for the MCP server: halfsize --mcp
#
# Glama builds a server from a Dockerfile before it can list its tools, so this
# file is also how the repository gets tested without a Node install. The source
# is copied in rather than installed from npm, which keeps the image on the same
# commit as the checkout. FFmpeg comes from the base distribution; the optional
# ffmpeg-static package is skipped so nothing is downloaded when the container
# starts.
FROM node:22-slim

RUN apt-get update \
 && apt-get install -y --no-install-recommends ffmpeg \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --omit=optional \
 && npm cache clean --force
COPY bin ./bin
COPY src ./src

# Mount the folder that holds the videos here.
WORKDIR /video

ENTRYPOINT ["node", "/app/bin/halfsize.mjs", "--mcp"]
