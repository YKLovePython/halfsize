# Container image for the MCP server: halfsize --mcp
#
# Glama and similar directories build a server from a Dockerfile, so this file
# is also what makes the repository testable without a Node install. FFmpeg comes
# from the base distribution; the optional ffmpeg-static package is skipped so
# nothing is downloaded when the container starts.
#
# Bump the version below when a new release is published.
FROM node:22-slim

RUN apt-get update \
 && apt-get install -y --no-install-recommends ffmpeg \
 && rm -rf /var/lib/apt/lists/*

RUN npm install --global --omit=optional halfsize@0.3.0 \
 && npm cache clean --force

# Mount the folder that holds the videos here.
WORKDIR /video

ENTRYPOINT ["halfsize", "--mcp"]
