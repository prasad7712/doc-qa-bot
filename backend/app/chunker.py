import re

HEADING_RE = re.compile(r"^(#{1,6})\s+(.+)$")


def _split_into_blocks(text: str) -> list[str]:
    """Split text on blank lines while keeping fenced code blocks intact."""
    blocks: list[str] = []
    current_lines: list[str] = []
    in_code_block = False

    for line in text.split("\n"):
        stripped = line.strip()
        if stripped.startswith("```"):
            in_code_block = not in_code_block
            current_lines.append(line)
            continue

        if not in_code_block and stripped == "":
            if current_lines:
                blocks.append("\n".join(current_lines))
                current_lines = []
        else:
            current_lines.append(line)

    if current_lines:
        blocks.append("\n".join(current_lines))

    return blocks


def _split_oversized_block(block: str, max_words: int) -> list[str]:
    """Split a single block that exceeds max_words along line or word boundaries."""
    lines = block.split("\n")
    parts: list[str] = []
    current_lines: list[str] = []
    current_words = 0

    for line in lines:
        line_words = len(line.split())
        if line_words > max_words:
            if current_lines:
                parts.append("\n".join(current_lines))
                current_lines = []
                current_words = 0
            words = line.split()
            for i in range(0, len(words), max_words):
                parts.append(" ".join(words[i : i + max_words]))
            continue

        if current_words + line_words > max_words and current_lines:
            parts.append("\n".join(current_lines))
            current_lines = [line]
            current_words = line_words
        else:
            current_lines.append(line)
            current_words += line_words

    if current_lines:
        parts.append("\n".join(current_lines))

    return parts


def chunk_document(text: str, chunk_size: int = 400, overlap: int = 50) -> list[str]:
    """
    Split documents into chunks while preserving Markdown indentation,
    keeping fenced code blocks intact, and carrying section headings across splits.
    """
    # Normalize Windows/Mac line endings and collapse 3+ blank lines; keep spaces intact
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    text = re.sub(r"\n{3,}", "\n\n", text).strip()
    if not text:
        return []

    raw_blocks = _split_into_blocks(text)

    # Expand any single block larger than chunk_size (e.g., long bullet lists)
    blocks: list[str] = []
    for block in raw_blocks:
        if len(block.split()) > chunk_size:
            blocks.extend(_split_oversized_block(block, chunk_size))
        else:
            blocks.append(block)

    chunks: list[str] = []
    current_chunk: list[str] = []
    current_length = 0
    current_heading: str | None = None

    for block in blocks:
        first_line = block.split("\n", 1)[0].strip()
        if HEADING_RE.match(first_line):
            current_heading = first_line

        block_length = len(block.split())

        if current_chunk and current_length + block_length > chunk_size:
            chunks.append("\n\n".join(current_chunk))

            # Start next chunk with overlap, plus active heading if not already present
            new_chunk: list[str] = []
            new_length = 0

            if current_heading and not HEADING_RE.match(first_line):
                new_chunk.append(current_heading)
                new_length += len(current_heading.split())

            if overlap > 0:
                prev_words = chunks[-1].split()[-overlap:]
                overlap_text = " ".join(prev_words)
                if overlap_text != current_heading:
                    new_chunk.append(overlap_text)
                    new_length += len(prev_words)

            new_chunk.append(block)
            current_chunk = new_chunk
            current_length = new_length + block_length
        else:
            current_chunk.append(block)
            current_length += block_length

    if current_chunk:
        chunks.append("\n\n".join(current_chunk))

    return chunks