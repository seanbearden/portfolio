# The Guide service. Not deployed yet: the beta/cutover workflow builds it.
# Build context is guide/, with the site's corpus copied in first:
#   cp site/dist/guide/corpus.json guide/corpus.json && docker build -t guide guide/
FROM python:3.13-slim

WORKDIR /app
RUN adduser --system --no-create-home --group --disabled-password appuser

COPY pyproject.toml .
COPY guide_service/ guide_service/
# The gemini extra is in the image so switching backend is a variable, not a rebuild. It is imported only if selected.
RUN pip install --no-cache-dir ".[gemini]"

COPY corpus.json .
USER appuser
ENV GUIDE_CORPUS=/app/corpus.json PORT=8080
EXPOSE 8080
CMD ["sh", "-c", "uvicorn guide_service.app:app --host 0.0.0.0 --port ${PORT} --proxy-headers"]
