FROM python:3.12-slim

WORKDIR /app
COPY . /app

ENV PORT=8787
EXPOSE 8787

CMD ["python", "server.py"]
