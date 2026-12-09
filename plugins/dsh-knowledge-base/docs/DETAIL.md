# Knowledge base

A visual manager for a local, folder-based knowledge base, plus a set of agent tools over the same files.

## What it does

- **One local folder, everything is a real file.** The knowledge base lives in `<default workspace>/knowledge-base` (configurable via the plugin's `rootDir` config). Back it up, edit it, or open it with any other tool.
- **Folders are categories.** Create nested folders from the sidebar tree and move entries by renaming them to a new path.
- **Write notes.** Create and edit Markdown notes with a live preview; any other text file can be viewed and edited too.
- **Upload and import.** Upload files by picker or drag & drop into the current folder, or import a file from anywhere on this machine by its absolute path.
- **Find things.** Full-text search over file names and text content, with one click to open the match.
- **Preview and download.** Images render inline; every file can be downloaded through the panel.

## Assistant tools

The assistant can consult and extend the same knowledge base through four tools:

| Tool | Purpose |
| --- | --- |
| `kb_list` | Show the folder/file tree (bounded). |
| `kb_search` | Case-insensitive search of names and text content. |
| `kb_read` | Read a text file by its knowledge-base-relative path. |
| `kb_write` | Create or overwrite a text file (folders are created as needed). |

## Limits

- Text files open up to 512 KB in the editor (a notice is shown when truncated); binary previews up to 16 MB.
- Uploads are capped by the RPC body limit (about 48 MB of file data per request).
- Import copies the file into the knowledge base; it does not move it.
- Deleting a folder deletes everything inside it, with a confirmation.
