FROM node:24-alpine

WORKDIR /app
COPY ip_watcher.js /app/

ENV LANG=C.UTF-8

CMD ["node", "ip_watcher.js"]

