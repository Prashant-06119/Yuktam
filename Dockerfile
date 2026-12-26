FROM node:24-alpine
WORKDIR /srv/yuktam
COPY --chown=node:node *.js *.html *.css package.json ./
COPY --chown=node:node studio/ ./studio/
RUN mkdir /data && chown node:node /data
ENV NODE_ENV=production DB_PATH=/data/yuktam.sqlite PORT=4178
USER node
VOLUME ["/data"]
EXPOSE 4178
HEALTHCHECK --interval=30s --timeout=5s CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node","server.js"]
