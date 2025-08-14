# Image Scraper

A TypeScript-based web scraper built with Deno that automatically finds and downloads images from web pages.

## Quick Start

```bash
deno task scrape https://wcygan.net/anton
```

## How It Works

The image scraper works in four main steps:

### 1. **Fetch the Web Page**
When you provide a URL, the scraper sends an HTTP request to fetch the HTML content of that page.

### 2. **Parse HTML Content**
The scraper uses a DOM parser to analyze the HTML and find images in three ways:
- **`<img>` tags**: Looks for `src` attributes in image elements
- **CSS backgrounds**: Searches for `background-image: url(...)` in style attributes
- **`<source>` tags**: Checks `srcset` attributes in responsive image elements

### 3. **Resolve Image URLs**
Found image URLs are converted to absolute URLs by:
- Keeping already absolute URLs (starting with `http://` or `https://`)
- Converting relative URLs (like `/image.jpg`) to absolute ones using the page's base URL
- Handling protocol-relative URLs (starting with `//`)

### 4. **Download and Save**
Each image is:
- Downloaded using HTTP requests
- Validated to ensure it's actually an image file
- Saved to the `/img` directory with a clean filename
- Deduplicated to avoid downloading the same image twice

## Usage Examples

### Basic Usage
```bash
# Scrape images from a webpage
deno task scrape https://example.com

# Use the full command format
deno task scrape --url https://example.com

# Specify custom output directory
deno task scrape --url https://example.com --output ./downloads
```

### Development Mode
```bash
# Run with file watching (restarts on code changes)
deno task dev https://example.com
```

### Testing
```bash
# Run integration tests
deno task test
```

## File Structure

```
image-scraper/
├── scripts/
│   └── scrape-images.ts     # Main scraper script
├── tests/
│   └── integration/         # Integration tests
├── img/                     # Downloaded images (git ignored)
├── deno.json               # Task configuration
└── README.md               # This file
```

## Features

- **Smart Image Detection**: Finds images in HTML, CSS, and responsive image elements
- **URL Resolution**: Handles relative, absolute, and protocol-relative URLs
- **Error Handling**: Gracefully handles network errors and invalid images
- **Progress Feedback**: Shows download progress and success/failure status
- **Deduplication**: Avoids downloading the same image multiple times
- **File Validation**: Ensures downloaded content is actually image data

## Technical Details

The scraper is built using:
- **Deno**: Modern JavaScript/TypeScript runtime
- **JSR Packages**: Standard library modules from the JSR registry
- **DOM Parser**: For HTML parsing and manipulation
- **Native HTTP**: Uses Deno's built-in fetch API

### Key Components

- **ImageScraper Class**: Main scraper logic with methods for fetching, parsing, and downloading
- **URL Resolution**: Smart handling of different URL formats
- **File Management**: Automatic directory creation and file naming
- **Error Recovery**: Continues processing even if individual images fail

### Permissions Required

The script needs these Deno permissions:
- `--allow-net`: To fetch web pages and download images
- `--allow-read`: To check existing files
- `--allow-write`: To create directories and save images
