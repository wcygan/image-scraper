#!/usr/bin/env -S deno run --allow-net --allow-read --allow-write

import { parseArgs } from "@std/cli/parse-args";
import { ensureDir } from "@std/fs/ensure-dir";
import { basename, extname, join } from "@std/path";
import { DOMParser } from "@b-fuze/deno-dom";

interface ScrapedImage {
  url: string;
  filename: string;
  src: string;
}

class ImageScraper {
  private baseUrl: string;
  private outputDir: string;
  private downloadedUrls = new Set<string>();

  constructor(url: string, outputDir = "./img") {
    this.baseUrl = url;
    this.outputDir = outputDir;
  }

  async scrape(): Promise<void> {
    console.log(`🌐 Fetching page: ${this.baseUrl}`);
    
    try {
      const response = await fetch(this.baseUrl);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const html = await response.text();
      const images = this.extractImageUrls(html);
      
      console.log(`🖼️  Found ${images.length} images`);
      
      await ensureDir(this.outputDir);
      
      for (const image of images) {
        await this.downloadImage(image);
      }
      
      console.log(`✅ Successfully downloaded ${this.downloadedUrls.size} unique images to ${this.outputDir}`);
    } catch (error) {
      console.error(`❌ Error scraping images: ${error.message}`);
      Deno.exit(1);
    }
  }

  private extractImageUrls(html: string): ScrapedImage[] {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, "text/html");
    const images: ScrapedImage[] = [];

    if (!doc) {
      console.warn("⚠️  Failed to parse HTML");
      return images;
    }

    // Extract images from <img> tags
    const imgElements = doc.querySelectorAll("img");
    for (const img of imgElements) {
      const src = img.getAttribute("src");
      if (src) {
        const absoluteUrl = this.resolveUrl(src);
        if (this.isValidImageUrl(absoluteUrl)) {
          images.push({
            url: absoluteUrl,
            filename: this.generateFilename(absoluteUrl),
            src: src
          });
        }
      }
    }

    // Extract images from CSS background-image properties
    const elementsWithBg = doc.querySelectorAll("[style*='background-image']");
    for (const element of elementsWithBg) {
      const style = element.getAttribute("style") || "";
      const bgImageMatch = style.match(/background-image:\s*url\(['"]?([^'")\s]+)['"]?\)/);
      if (bgImageMatch) {
        const src = bgImageMatch[1];
        const absoluteUrl = this.resolveUrl(src);
        if (this.isValidImageUrl(absoluteUrl)) {
          images.push({
            url: absoluteUrl,
            filename: this.generateFilename(absoluteUrl),
            src: src
          });
        }
      }
    }

    // Extract images from <source> tags in <picture> elements
    const sourceElements = doc.querySelectorAll("source");
    for (const source of sourceElements) {
      const srcset = source.getAttribute("srcset");
      if (srcset) {
        // Parse srcset (simplified - takes the first URL)
        const firstUrl = srcset.split(",")[0].trim().split(" ")[0];
        const absoluteUrl = this.resolveUrl(firstUrl);
        if (this.isValidImageUrl(absoluteUrl)) {
          images.push({
            url: absoluteUrl,
            filename: this.generateFilename(absoluteUrl),
            src: firstUrl
          });
        }
      }
    }

    return this.deduplicateImages(images);
  }

  private resolveUrl(url: string): string {
    try {
      // If it's already an absolute URL, return as is
      if (url.startsWith("http://") || url.startsWith("https://")) {
        return url;
      }
      
      // Handle protocol-relative URLs
      if (url.startsWith("//")) {
        const baseProtocol = new URL(this.baseUrl).protocol;
        return `${baseProtocol}${url}`;
      }
      
      // Resolve relative URLs
      return new URL(url, this.baseUrl).href;
    } catch {
      // If URL parsing fails, return the original
      return url;
    }
  }

  private isValidImageUrl(url: string): boolean {
    try {
      const urlObj = new URL(url);
      const pathname = urlObj.pathname.toLowerCase();
      const imageExtensions = [".jpg", ".jpeg", ".png", ".gif", ".webp", ".svg", ".bmp", ".ico"];
      
      // Check if URL has an image extension
      const hasImageExt = imageExtensions.some(ext => pathname.endsWith(ext));
      
      // Also check for common image URL patterns (even without extensions)
      const hasImagePattern = /\.(jpg|jpeg|png|gif|webp|svg|bmp|ico)(\?|$)/i.test(pathname);
      
      return hasImageExt || hasImagePattern;
    } catch {
      return false;
    }
  }

  private generateFilename(url: string): string {
    try {
      const urlObj = new URL(url);
      let filename = basename(urlObj.pathname);
      
      // If no filename or extension, generate one
      if (!filename || !extname(filename)) {
        const timestamp = Date.now();
        filename = `image-${timestamp}.jpg`;
      }
      
      // Sanitize filename
      filename = filename.replace(/[^a-zA-Z0-9.-]/g, "_");
      
      return filename;
    } catch {
      const timestamp = Date.now();
      return `image-${timestamp}.jpg`;
    }
  }

  private deduplicateImages(images: ScrapedImage[]): ScrapedImage[] {
    const seen = new Set<string>();
    return images.filter(img => {
      if (seen.has(img.url)) {
        return false;
      }
      seen.add(img.url);
      return true;
    });
  }

  private async downloadImage(image: ScrapedImage): Promise<void> {
    if (this.downloadedUrls.has(image.url)) {
      return;
    }

    try {
      console.log(`📥 Downloading: ${image.url}`);
      
      const response = await fetch(image.url);
      if (!response.ok) {
        console.warn(`⚠️  Failed to download ${image.url}: HTTP ${response.status}`);
        return;
      }

      const contentType = response.headers.get("content-type");
      if (contentType && !contentType.startsWith("image/")) {
        console.warn(`⚠️  Skipping ${image.url}: not an image (${contentType})`);
        return;
      }

      const arrayBuffer = await response.arrayBuffer();
      const filePath = join(this.outputDir, image.filename);
      
      await Deno.writeFile(filePath, new Uint8Array(arrayBuffer));
      
      this.downloadedUrls.add(image.url);
      console.log(`✅ Saved: ${image.filename}`);
      
    } catch (error) {
      console.warn(`⚠️  Failed to download ${image.url}: ${error.message}`);
    }
  }
}

async function main() {
  const args = parseArgs(Deno.args, {
    string: ["url", "output"],
    alias: {
      u: "url",
      o: "output",
      h: "help"
    },
    boolean: ["help"]
  });

  if (args.help || (!args.url && Deno.args.length === 0)) {
    console.log(`
🖼️  Image Scraper

Usage:
  deno task scrape --url <URL>           Scrape images from URL
  deno task scrape <URL>                 Scrape images from URL (shorthand)
  deno task scrape --url <URL> --output <DIR>  Specify output directory

Options:
  -u, --url <URL>        The URL to scrape images from
  -o, --output <DIR>     Output directory (default: ./img)
  -h, --help             Show this help message

Examples:
  deno task scrape https://wcygan.net/anton
  deno task scrape --url https://example.com --output ./downloads
    `);
    Deno.exit(0);
  }

  // Allow URL as positional argument
  const url = args.url || Deno.args[0];
  
  if (!url) {
    console.error("❌ Error: URL is required");
    console.log("Use --help for usage information");
    Deno.exit(1);
  }

  // Validate URL
  try {
    new URL(url);
  } catch {
    console.error("❌ Error: Invalid URL provided");
    Deno.exit(1);
  }

  const outputDir = args.output || "./img";
  const scraper = new ImageScraper(url, outputDir);
  
  await scraper.scrape();
}

if (import.meta.main) {
  main();
}