const puppeteer = require("puppeteer");
const XLSX = require("xlsx");

// Simple delay helper
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
// Random delay (2–5 sec)
const randomDelay = () => delay(2000 + Math.random() * 3000);

async function scrapeGoogleMaps(pincode, profession) {
  const browser = await puppeteer.launch({ headless: false, defaultViewport: null });
  const page = await browser.newPage();

  const searchQuery = `${profession} in ${pincode}`;
  const mapsUrl = `https://www.google.com/maps/search/${encodeURIComponent(searchQuery)}`;

  console.log(`🔍 Searching: ${searchQuery}`);
  await page.goto(mapsUrl, { waitUntil: "networkidle2" });
  await delay(5000);

  let results = [];

  // Scroll to load all listings
  console.log("📜 Scrolling listings...");
  try {
    while (true) {
      const scrollable = await page.$(".m6QErb.DxyBCb.kA9KIf.dS8AEf");
      if (!scrollable) break;

      const prevHeight = await page.evaluate(el => el.scrollHeight, scrollable);
      await page.evaluate(el => el.scrollBy(0, el.scrollHeight), scrollable);
      await delay(2500);

      const newHeight = await page.evaluate(el => el.scrollHeight, scrollable);
      if (newHeight === prevHeight) break;
    }
  } catch (e) {
    console.log("⚠️ Scrolling done or no results.");
  }

  const listings = await page.$$(".Nv2PK");
  console.log(`✅ Found ${listings.length} places, scraping details...`);

  for (let i = 0; i < listings.length; i++) {
    try {
      await listings[i].click();
      await delay(4000);

      const name = await page.$eval("h1.DUwDvf", el => el.innerText).catch(() => "N/A");
      const address = await page.$eval("button[data-item-id='address'] div span", el => el.innerText).catch(() => "N/A");
      const phone = await page.$eval("button[data-item-id*='phone'] div span", el => el.innerText).catch(() => "N/A");
      const website = await page.$eval("a[data-item-id='authority'] div span", el => el.innerText).catch(() => "N/A");
      const email = await page.$eval("button[data-item-id*='email'] div span", el => el.innerText).catch(() => "N/A");

      results.push({ name, address, phone, website, email });
      console.log(`✔️ Scraped: ${name}`);

      await randomDelay();
    } catch (err) {
      console.log(`❌ Error scraping listing ${i + 1}: ${err.message}`);
    }
  }

  await browser.close();

  // Save results to Excel
  const worksheet = XLSX.utils.json_to_sheet(results);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Places");
  const filename = `${profession}_${pincode}.xlsx`;
  XLSX.writeFile(workbook, filename);

  console.log(`\n📁 Data saved to ${filename}`);
}

// Run with args
const pincode = process.argv[2];
const profession = process.argv[3];

if (!pincode || !profession) {
  console.log("Usage: node scraper.js <pincode> <profession>");
  process.exit(1);
}

scrapeGoogleMaps(pincode, profession);
