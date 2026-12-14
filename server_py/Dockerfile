FROM python:3.12-slim

WORKDIR /app
ENV PYTHONUNBUFFERED=1
ENV PORT=3002
ENV DB_PATH=/data/planner.db

COPY server_py ./server_py
COPY dist ./dist
COPY public ./public

RUN mkdir -p /data

EXPOSE 3002
VOLUME ["/data"]

CMD ["python3", "server_py/server.py"]
