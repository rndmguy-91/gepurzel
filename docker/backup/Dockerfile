FROM postgres:18-alpine
COPY --chmod=755 backup.sh /usr/local/bin/backup.sh
ENTRYPOINT ["/usr/local/bin/backup.sh"]
