import ast
import json
import logging
import os
import re
from pathlib import Path
from typing import Any, Dict

import frontmatter
from langchain_text_splitters import MarkdownHeaderTextSplitter

ROOT = Path(__file__).resolve().parent.parent
CONTENT_DIR = ROOT / "content"

logger = logging.getLogger(__name__)

def parse_md_defensive(content: str) -> Dict[str, Any]:
    """Manually parse frontmatter to handle unescaped quotes and JSON-like lists."""
    fm_match = re.match(r'^---\s*\n(.*?)\n---\s*\n(.*)', content, re.DOTALL)
    if not fm_match:
        return {"content": content}

    fm_text = fm_match.group(1)
    body_text = fm_match.group(2)

    metadata = {}
    for line in fm_text.split('\n'):
        if ':' in line:
            key, val = line.split(':', 1)
            key = key.strip()
            val = val.strip()
            # Use ast.literal_eval for both quoted scalars ("...", '...') and
            # list literals (["A", "B"]). It correctly handles either quote
            # style and won't corrupt apostrophes inside strings the way
            # manual `val[1:-1]` slicing or `val.replace("'", '"')` would.
            if (val.startswith('"') and val.endswith('"')) or \
               (val.startswith("'") and val.endswith("'")) or \
               (val.startswith('[') and val.endswith(']')):
                try:
                    val = ast.literal_eval(val)
                except (ValueError, SyntaxError):
                    pass
            metadata[key] = val

    metadata["content"] = body_text
    return metadata

def chunk_markdown(file_path, content_type):
    """Parse MD file and split by headers."""
    file_path = Path(file_path).resolve()
    with open(file_path, 'r', encoding='utf-8') as f:
        content = f.read()

    try:
        post = frontmatter.loads(content)
        metadata = post.metadata
        body = post.content
    except Exception as exc:
        logger.warning("Failed to parse frontmatter for %s: %s. Falling back to defensive parser.", file_path, exc)
        metadata = parse_md_defensive(content)
        body = metadata.pop("content", "")

    headers_to_split_on = [
        ("#", "Header 1"),
        ("##", "Header 2"),
        ("###", "Header 3"),
    ]

    markdown_splitter = MarkdownHeaderTextSplitter(headers_to_split_on=headers_to_split_on)
    chunks = markdown_splitter.split_text(body)

    results = []
    for i, chunk in enumerate(chunks):
        # Combine headers into a single title for context if needed
        header_context = " > ".join([v for k, v in chunk.metadata.items() if k.startswith("Header")])
        title = metadata.get('title', file_path.stem)
        if header_context:
            chunk_title = f"{title}: {header_context}"
        else:
            chunk_title = title

        results.append({
            "content": chunk.page_content,
            "metadata": {
                "source": str(file_path.relative_to(ROOT)),
                "title": chunk_title,
                "slug": metadata.get('slug', slugify(title)),
                "type": content_type,
                "chunk_index": i
            }
        })
    return results

def slugify(title):
    slug = title.lower()
    slug = re.sub(r"[^a-z0-9]+", "-", slug)
    slug = slug.strip("-")
    return slug

def process_publications():
    """Each publication is its own chunk."""
    pub_file = CONTENT_DIR / "publications.json"
    if not pub_file.exists():
        return []

    with open(pub_file, 'r', encoding='utf-8') as f:
        pubs = json.load(f)

    results = []
    for i, pub in enumerate(pubs):
        content = f"Title: {pub['title']}\nJournal: {pub.get('journal', 'N/A')}\nYear: {pub.get('year', 'N/A')}"
        if pub.get('type'):
            content += f"\nType: {pub['type']}"

        results.append({
            "content": content,
            "metadata": {
                "source": "content/publications.json",
                "title": pub['title'],
                "slug": slugify(pub['title']),
                "type": "publication",
                "chunk_index": i
            }
        })
    return results

def process_home():
    """Split home.json into Bio, Experience, Education, Awards, Skills chunks."""
    home_file = CONTENT_DIR / "home.json"
    if not home_file.exists():
        return []

    with open(home_file, 'r', encoding='utf-8') as f:
        home = json.load(f)

    results = []

    # Bio
    bio_content = ""
    if isinstance(home.get('bio'), list):
        bio_content = "\n\n".join(home['bio'])
    else:
        bio_content = home.get('bio', '')

    if bio_content:
        results.append({
            "content": bio_content,
            "metadata": {
                "source": "content/home.json",
                "title": "Sean Bearden - Bio",
                "slug": "about-bio",
                "type": "bio",
                "chunk_index": 0
            }
        })

    # Experience
    for i, exp in enumerate(home.get('experience', [])):
        content = f"Company: {exp['company']}\nRole: {exp['role']}\nPeriod: {exp['period']}\nHighlights:\n- " + "\n- ".join(exp['highlights'])
        results.append({
            "content": content,
            "metadata": {
                "source": "content/home.json",
                "title": f"Experience: {exp['company']}",
                "slug": f"exp-{slugify(exp['company'])}",
                "type": "experience",
                "chunk_index": i
            }
        })

    # Education
    for i, edu in enumerate(home.get('education', [])):
        content = f"Degree: {edu['degree']}\nSchool: {edu['school']}\nYear: {edu['year']}"
        results.append({
            "content": content,
            "metadata": {
                "source": "content/home.json",
                "title": f"Education: {edu['degree']}",
                "slug": f"edu-{slugify(edu['degree'])}",
                "type": "education",
                "chunk_index": i
            }
        })

    # Skills
    skills = home.get('skills', {})
    skills_content = "Technical Skills:\n"
    for category, items in skills.items():
        skills_content += f"- {category.capitalize()}: {', '.join(items)}\n"

    results.append({
        "content": skills_content.strip(),
        "metadata": {
            "source": "content/home.json",
            "title": "Technical Skills",
            "slug": "skills",
            "type": "skills",
            "chunk_index": 0
        }
    })

    # Awards
    awards = home.get('awards', [])
    if awards:
        results.append({
            "content": "Awards and Honors:\n- " + "\n- ".join(awards),
            "metadata": {
                "source": "content/home.json",
                "title": "Awards and Honors",
                "slug": "awards",
                "type": "awards",
                "chunk_index": 0
            }
        })

    # Press & Media — each item its own chunk so the agent can cite specific articles
    for i, item in enumerate(home.get('press', [])):
        title = item.get('title', '')
        source = item.get('source', '')
        date = item.get('date', '')
        url = item.get('url', '')
        content = f"Press: {title}\nSource: {source}\nDate: {date}"
        if url:
            content += f"\nURL: {url}"
        results.append({
            "content": content,
            "metadata": {
                "source": "content/home.json",
                "title": f"Press: {title}",
                "slug": f"press-{slugify(title)}" if title else f"press-{i}",
                "type": "press",
                "chunk_index": i
            }
        })

    return results

def get_all_chunks():
    all_chunks = []

    # Blog
    blog_dir = CONTENT_DIR / "blog"
    if blog_dir.exists():
        for md_file in blog_dir.glob("*.md"):
            all_chunks.extend(chunk_markdown(md_file, "blog"))

    # Portfolio
    portfolio_dir = CONTENT_DIR / "portfolio"
    if portfolio_dir.exists():
        for md_file in portfolio_dir.glob("*.md"):
            all_chunks.extend(chunk_markdown(md_file, "portfolio"))

    # Publications
    all_chunks.extend(process_publications())

    # Home
    all_chunks.extend(process_home())

    return all_chunks

import time
from google.cloud.sql.connector import Connector
from google import genai
from google.genai import types

# Configuration
PROJECT_ID = os.environ.get("GCP_PROJECT_ID")
REGION = os.environ.get("GCP_REGION", "us-central1")
INSTANCE_NAME = os.environ.get("GCP_SQL_INSTANCE", "portfolio-db")
DB_NAME = "portfolio_vector"
DB_USER = os.environ.get("GCP_SQL_USER") # Should be the SA email without .gserviceaccount.com
EMBEDDING_MODEL = "gemini-embedding-001"
EMBEDDING_DIM = 768

def get_embeddings(texts):
    """Generate embeddings using gemini-embedding-001."""
    if os.environ.get("SIMULATE"):
        print(f"SIMULATE: Generating dummy embeddings for {len(texts)} texts.")
        return [[0.0] * 768 for _ in texts]

    # google-genai replaces vertexai.language_models, which Google deprecated
    # with a removal date of 2026-06-24. gemini-embedding-001 returns 3072 dimensions by
    # default, so request EMBEDDING_DIM explicitly to match the vector(768)
    # column. One text per request keeps us clear of per-request input limits;
    # the corpus is ~60 chunks.
    client = genai.Client(vertexai=True, project=PROJECT_ID, location=REGION)
    config = types.EmbedContentConfig(
        task_type="RETRIEVAL_DOCUMENT",
        output_dimensionality=EMBEDDING_DIM,
    )

    all_embeddings = []
    for text in texts:
        response = client.models.embed_content(
            model=EMBEDDING_MODEL, contents=text, config=config
        )
        values = response.embeddings[0].values
        if len(values) != EMBEDDING_DIM:
            raise ValueError(
                f"Expected {EMBEDDING_DIM}-dim embedding, got {len(values)}"
            )
        all_embeddings.append(values)

    return all_embeddings

def to_vector_literal(values):
    """Format a list of floats as a pgvector text literal, e.g. '[0.1,0.2]'."""
    return "[" + ",".join(repr(float(v)) for v in values) + "]"

def init_db(conn):
    """Initialize the database with pgvector and table."""
    cur = conn.cursor()
    try:
        cur.execute("CREATE EXTENSION IF NOT EXISTS vector")
        cur.execute(f"""
            CREATE TABLE IF NOT EXISTS portfolio_chunks (
                id SERIAL PRIMARY KEY,
                content TEXT NOT NULL,
                metadata JSONB NOT NULL,
                embedding vector({EMBEDDING_DIM})
            )
        """)
        # Create index for faster search
        cur.execute("CREATE INDEX IF NOT EXISTS portfolio_chunks_embedding_idx ON portfolio_chunks USING hnsw (embedding vector_cosine_ops)")
        conn.commit()
    finally:
        cur.close()

def upsert_chunks(conn, chunks, embeddings):
    """Replace all rows with the new chunks in one transaction.

    The Cloud SQL Python Connector supports pg8000 (not psycopg2), and
    pg8000 has no pgvector adapter, so embeddings are sent as text literals
    and cast with ::vector. TRUNCATE and the inserts commit together, so a
    failed run leaves the previous index in place.
    """
    rows = [
        (chunk['content'], json.dumps(chunk['metadata']), to_vector_literal(embedding))
        for chunk, embedding in zip(chunks, embeddings)
    ]
    cur = conn.cursor()
    try:
        cur.execute("TRUNCATE TABLE portfolio_chunks RESTART IDENTITY")
        cur.executemany(
            "INSERT INTO portfolio_chunks (content, metadata, embedding) "
            "VALUES (%s, %s::jsonb, %s::vector)",
            rows,
        )
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        cur.close()

def run_ingestion():
    if not PROJECT_ID and not os.environ.get("SIMULATE"):
        print("GCP_PROJECT_ID not set. Skipping ingestion.")
        return

    print("Loading content and chunking...")
    chunks = get_all_chunks()
    texts = [c['content'] for c in chunks]

    print(f"Generating embeddings for {len(chunks)} chunks...")
    try:
        embeddings = get_embeddings(texts)
    except Exception as e:
        print(f"Error generating embeddings: {e}")
        if os.environ.get("SIMULATE") or not PROJECT_ID:
            print("SIMULATE or Missing Project ID: Falling back to dummy embeddings.")
            embeddings = [[0.0] * 768 for _ in chunks]
        else:
            raise

    if os.environ.get("SIMULATE") or not PROJECT_ID:
        print(f"SIMULATE or Missing Project ID: Successfully chunked {len(chunks)} items. Skipping Cloud SQL upload.")
        return

    print("Connecting to Cloud SQL...")
    connector = Connector()

    def getconn():
        conn = connector.connect(
            f"{PROJECT_ID}:{REGION}:{INSTANCE_NAME}",
            "pg8000",
            user=DB_USER,
            db=DB_NAME,
            enable_iam_auth=True
        )
        return conn

    conn = getconn()
    init_db(conn)

    print("Upserting chunks...")
    upsert_chunks(conn, chunks, embeddings)

    conn.close()
    connector.close()
    print("Ingestion complete.")

if __name__ == "__main__":
    run_ingestion()
