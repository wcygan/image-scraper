import { assertEquals, assertExists } from "jsr:@std/assert";
import { exists } from "@std/fs/exists";
import { join } from "@std/path";

const TEST_URL = "https://wcygan.net/anton";
const TEST_OUTPUT_DIR = "./test-img";
const EXPECTED_IMAGE = "anton.jpg";

Deno.test({
  name: "Integration Test: Scrape Anton Image",
  async fn() {
    // Clean up any existing test output directory
    try {
      await Deno.remove(TEST_OUTPUT_DIR, { recursive: true });
    } catch {
      // Directory might not exist, that's fine
    }

    // Run the scraper script
    const command = new Deno.Command(Deno.execPath(), {
      args: [
        "run",
        "--allow-net",
        "--allow-read",
        "--allow-write",
        "scripts/scrape-images.ts",
        "--url",
        TEST_URL,
        "--output",
        TEST_OUTPUT_DIR,
      ],
      stdout: "piped",
      stderr: "piped",
    });

    const { code, stdout, stderr } = await command.output();
    const stdoutText = new TextDecoder().decode(stdout);
    const stderrText = new TextDecoder().decode(stderr);

    console.log("Scraper output:", stdoutText);
    if (stderrText) {
      console.log("Scraper stderr:", stderrText);
    }

    // Assert the script ran successfully
    assertEquals(code, 0, `Scraper script failed with exit code ${code}`);

    // Assert the test output directory was created
    const outputDirExists = await exists(TEST_OUTPUT_DIR);
    assertEquals(outputDirExists, true, "Test output directory should exist");

    // Assert the expected image file was downloaded
    const imagePath = join(TEST_OUTPUT_DIR, EXPECTED_IMAGE);
    const imageExists = await exists(imagePath);
    assertEquals(imageExists, true, `Expected image ${EXPECTED_IMAGE} should exist`);

    // Assert the image file has content (not empty)
    const imageStats = await Deno.stat(imagePath);
    assertEquals(imageStats.isFile, true, "Downloaded file should be a regular file");
    assertEquals(imageStats.size > 0, true, "Downloaded image should not be empty");

    // Assert the output contains expected success messages
    assertEquals(
      stdoutText.includes("Found 1 images"),
      true,
      "Should find exactly 1 image"
    );
    assertEquals(
      stdoutText.includes("anton.jpg"),
      true,
      "Should mention anton.jpg in output"
    );
    assertEquals(
      stdoutText.includes("Successfully downloaded 1 unique images"),
      true,
      "Should report successful download"
    );

    // Verify the downloaded image is actually an image by checking its size is reasonable
    // Anton's image should be larger than 1KB but smaller than 10MB
    assertEquals(
      imageStats.size > 1024,
      true,
      "Image should be larger than 1KB"
    );
    assertEquals(
      imageStats.size < 10 * 1024 * 1024,
      true,
      "Image should be smaller than 10MB"
    );

    console.log(`✅ Successfully downloaded ${EXPECTED_IMAGE} (${imageStats.size} bytes)`);

    // Clean up test output directory
    await Deno.remove(TEST_OUTPUT_DIR, { recursive: true });
  },
  sanitizeOps: false,
  sanitizeResources: false,
});

Deno.test({
  name: "Integration Test: Scrape with Invalid URL",
  async fn() {
    const invalidUrl = "https://invalid-domain-that-does-not-exist.com";
    
    const command = new Deno.Command(Deno.execPath(), {
      args: [
        "run",
        "--allow-net",
        "--allow-read",
        "--allow-write",
        "scripts/scrape-images.ts",
        "--url",
        invalidUrl,
        "--output",
        "./test-invalid",
      ],
      stdout: "piped",
      stderr: "piped",
    });

    const { code, stdout, stderr } = await command.output();
    const stdoutText = new TextDecoder().decode(stdout);
    const stderrText = new TextDecoder().decode(stderr);

    console.log("Invalid URL test output:", stdoutText);
    if (stderrText) {
      console.log("Invalid URL test stderr:", stderrText);
    }

    // Assert the script failed as expected
    assertEquals(code, 1, "Script should exit with code 1 for invalid URL");
    
    // Assert error message is displayed (check stderr since that's where the error goes)
    assertEquals(
      stderrText.includes("Error scraping images"),
      true,
      "Should display error message for invalid URL"
    );

    // Clean up if any directory was created
    try {
      await Deno.remove("./test-invalid", { recursive: true });
    } catch {
      // Directory might not exist, that's fine
    }
  },
  sanitizeOps: false,
  sanitizeResources: false,
});

Deno.test({
  name: "Integration Test: Help Command",
  async fn() {
    const command = new Deno.Command(Deno.execPath(), {
      args: [
        "run",
        "--allow-net",
        "--allow-read",
        "--allow-write",
        "scripts/scrape-images.ts",
        "--help",
      ],
      stdout: "piped",
      stderr: "piped",
    });

    const { code, stdout } = await command.output();
    const stdoutText = new TextDecoder().decode(stdout);

    // Assert the script shows help and exits successfully
    assertEquals(code, 0, "Help command should exit with code 0");
    
    // Assert help content is displayed
    assertEquals(
      stdoutText.includes("Image Scraper"),
      true,
      "Should display Image Scraper title"
    );
    assertEquals(
      stdoutText.includes("Usage:"),
      true,
      "Should display usage information"
    );
    assertEquals(
      stdoutText.includes("--url"),
      true,
      "Should mention --url option"
    );
  },
  sanitizeOps: false,
  sanitizeResources: false,
});