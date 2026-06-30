#!/usr/bin/env node

/**
 * Rogers 5G / LTE speed logger
 * No dependencies. Requires Node 18+ for built-in fetch.
 *
 * Default data use per run:
 * - Download: 25 MB
 * - Upload: 5 MB
 *
 * Example:
 * node rogers-speed-log.js --note "French Beach inside window 5G Auto"
 *
 * More detailed:
 * node rogers-speed-log.js \
 *   --location "French Beach / Shirley BC" \
 *   --mode "iPhone 14 hotspot, 5G Auto, inside window" \
 *   --note "Evening test, likely tower congestion"
 */

const fs = require("fs");
const os = require("os");
const { execFile } = require("child_process");
const { performance } = require("perf_hooks");

const args = parseArgs(process.argv.slice(2));

const CONFIG = {
	provider: args.provider || "Rogers",
	location: args.location || "French Beach / Shirley BC",
	mode: args.mode || "",
	note: args.note || "",
	pingHost: args["ping-host"] || "1.1.1.1",
	downloadMb: Number(args["down-mb"] || 25),
	uploadMb: Number(args["up-mb"] || 5),
	repeat: Number(args.repeat || 1),
	intervalMin: Number(args["interval-min"] || 0),
	csvFile: args.out || "rogers_speed_history.csv",
	reportFile: args.report || "rogers_latest_report.md",
};

main().catch((err) => {
	console.error("Test failed:", err.message);
	process.exit(1);
});

async function main() {
	console.log("\nRogers speed logger");
	console.log("-------------------");
	console.log(`Provider:      ${CONFIG.provider}`);
	console.log(`Location:      ${CONFIG.location}`);
	console.log(`Mode:          ${CONFIG.mode || "(not specified)"}`);
	console.log(`Ping host:     ${CONFIG.pingHost}`);
	console.log(`Download test: ${CONFIG.downloadMb} MB`);
	console.log(`Upload test:   ${CONFIG.uploadMb} MB`);
	console.log(`CSV output:    ${CONFIG.csvFile}`);
	console.log("");

	for (let i = 1; i <= CONFIG.repeat; i++) {
		if (CONFIG.repeat > 1) {
			console.log(`Run ${i} of ${CONFIG.repeat}`);
		}

		const result = await runOneTest();

		appendCsv(CONFIG.csvFile, result);
		writeMarkdownReport(CONFIG.reportFile, result);
		printResult(result);

		if (i < CONFIG.repeat) {
			const waitMs = CONFIG.intervalMin * 60 * 1000;
			console.log(`\nWaiting ${CONFIG.intervalMin} minute(s) before next run...\n`);
			await sleep(waitMs);
		}
	}

	console.log(`\nSaved history to: ${CONFIG.csvFile}`);
	console.log(`Saved latest report to: ${CONFIG.reportFile}`);
}

async function runOneTest() {
	const timestamp = new Date().toISOString();

	console.log("Collecting public IP info...");
	const ipInfo = await getIpInfo();

	console.log("Measuring idle ping...");
	const idlePings = await measurePings(CONFIG.pingHost, 5);

	console.log("Measuring download...");
	const download = await measureDownload(CONFIG.downloadMb);

	console.log("Measuring upload with loaded ping...");
	const uploadWithLoadedPing = await measureUploadWithLoadedPing(CONFIG.uploadMb);

	return {
		timestamp,
		provider: CONFIG.provider,
		location: CONFIG.location,
		mode: CONFIG.mode,
		note: CONFIG.note,
		pingHost: CONFIG.pingHost,

		publicIp: ipInfo.publicIp,
		ipVersion: ipInfo.ipVersion,
		ispOrg: ipInfo.ispOrg,
		asn: ipInfo.asn,
		ipCity: ipInfo.city,
		ipRegion: ipInfo.region,
		ipCountry: ipInfo.country,
		ipTimezone: ipInfo.timezone,
		cloudflareColo: ipInfo.cloudflareColo,
		cloudflareLoc: ipInfo.cloudflareLoc,
		cloudflareTls: ipInfo.cloudflareTls,

		downloadMbps: round(download.mbps, 2),
		uploadMbps: round(uploadWithLoadedPing.uploadMbps, 2),

		idlePingAvgMs: round(avg(idlePings), 1),
		idlePingMaxMs: round(max(idlePings), 1),
		idlePingSamples: idlePings.length,

		loadedUploadPingAvgMs: round(avg(uploadWithLoadedPing.loadedPings), 1),
		loadedUploadPingMaxMs: round(max(uploadWithLoadedPing.loadedPings), 1),
		loadedUploadPingSamples: uploadWithLoadedPing.loadedPings.length,

		downloadMbUsed: CONFIG.downloadMb,
		uploadMbUsed: CONFIG.uploadMb,
		hostname: os.hostname(),
		platform: `${os.platform()} ${os.release()}`,
	};
}

async function getIpInfo() {
	const info = {
		publicIp: "",
		ipVersion: "",
		ispOrg: "",
		asn: "",
		city: "",
		region: "",
		country: "",
		timezone: "",
		cloudflareColo: "",
		cloudflareLoc: "",
		cloudflareTls: "",
	};

	// Source 1: Cloudflare trace
	try {
		const res = await fetchWithTimeout("https://www.cloudflare.com/cdn-cgi/trace", 5000);

		if (res.ok) {
			const text = await res.text();
			const trace = parseCloudflareTrace(text);

			info.publicIp = trace.ip || info.publicIp;
			info.cloudflareColo = trace.colo || "";
			info.cloudflareLoc = trace.loc || "";
			info.cloudflareTls = trace.tls || "";
		}
	} catch {
		// Ignore IP lookup failures. Speed test should still run.
	}

	// Source 2: ipapi.co for ASN / ISP / approximate region
	try {
		const res = await fetchWithTimeout("https://ipapi.co/json/", 5000);

		if (res.ok) {
			const data = await res.json();

			info.publicIp = data.ip || info.publicIp;
			info.ipVersion = data.version || "";
			info.ispOrg = data.org || data.network || "";
			info.asn = data.asn || "";
			info.city = data.city || "";
			info.region = data.region || "";
			info.country = data.country_name || data.country || "";
			info.timezone = data.timezone || "";
		}
	} catch {
		// Ignore lookup failure.
	}

	return info;
}

async function fetchWithTimeout(url, timeoutMs) {
	const controller = new AbortController();
	const timeout = setTimeout(() => controller.abort(), timeoutMs);

	try {
		return await fetch(url, {
			signal: controller.signal,
			cache: "no-store",
			headers: {
				"User-Agent": "rogers-speed-log/1.0",
			},
		});
	} finally {
		clearTimeout(timeout);
	}
}

function parseCloudflareTrace(text) {
	const out = {};

	for (const line of text.split("\n")) {
		const idx = line.indexOf("=");
		if (idx === -1) continue;

		const key = line.slice(0, idx).trim();
		const value = line.slice(idx + 1).trim();

		out[key] = value;
	}

	return out;
}

async function measureDownload(sizeMb) {
	const bytes = Math.floor(sizeMb * 1024 * 1024);
	const url = `https://speed.cloudflare.com/__down?bytes=${bytes}&cachebust=${Date.now()}`;

	const start = performance.now();
	const res = await fetch(url, { cache: "no-store" });

	if (!res.ok) {
		throw new Error(`Download endpoint returned HTTP ${res.status}`);
	}

	const buffer = await res.arrayBuffer();
	const end = performance.now();

	const seconds = (end - start) / 1000;
	const mbps = (buffer.byteLength * 8) / seconds / 1_000_000;

	return { mbps, bytes: buffer.byteLength, seconds };
}

async function measureUploadWithLoadedPing(sizeMb) {
	const bytes = Math.floor(sizeMb * 1024 * 1024);
	const body = Buffer.alloc(bytes, "x");
	const url = `https://speed.cloudflare.com/__up?cachebust=${Date.now()}`;

	let stopPinging = false;
	const loadedPings = [];

	const pingLoop = (async () => {
		while (!stopPinging) {
			const p = await pingOnce(CONFIG.pingHost);
			if (Number.isFinite(p)) loadedPings.push(p);
			await sleep(300);
		}
	})();

	const start = performance.now();

	const res = await fetch(url, {
		method: "POST",
		body,
		headers: {
			"Content-Type": "application/octet-stream",
			"Content-Length": String(bytes),
		},
	});

	const end = performance.now();
	stopPinging = true;
	await pingLoop;

	if (!res.ok) {
		throw new Error(`Upload endpoint returned HTTP ${res.status}`);
	}

	const seconds = (end - start) / 1000;
	const uploadMbps = (bytes * 8) / seconds / 1_000_000;

	return {
		uploadMbps,
		bytes,
		seconds,
		loadedPings,
	};
}

async function measurePings(host, count) {
	const results = [];

	for (let i = 0; i < count; i++) {
		const p = await pingOnce(host);
		if (Number.isFinite(p)) results.push(p);
		await sleep(300);
	}

	if (results.length === 0) {
		throw new Error("Could not measure ping. Is the ping command available?");
	}

	return results;
}

function pingOnce(host) {
	return new Promise((resolve) => {
		const platform = os.platform();

		let cmd;
		let cmdArgs;

		if (platform === "win32") {
			cmd = "ping";
			cmdArgs = ["-n", "1", "-w", "2500", host];
		} else if (platform === "darwin") {
			cmd = "ping";
			cmdArgs = ["-c", "1", "-W", "2500", host];
		} else {
			cmd = "ping";
			cmdArgs = ["-c", "1", "-W", "3", host];
		}

		execFile(cmd, cmdArgs, { timeout: 4000 }, (err, stdout, stderr) => {
			const output = `${stdout}\n${stderr}`;

			// Matches:
			// time=123 ms
			// time=123.4 ms
			// time=123ms
			// time<1ms
			const match = output.match(/time[=<]\s*([\d.]+)\s*ms/i);

			if (!match) {
				resolve(NaN);
				return;
			}

			resolve(Number(match[1]));
		});
	});
}

function appendCsv(file, result) {
	const exists = fs.existsSync(file);

	const columns = [
		"timestamp",
		"provider",
		"location",
		"mode",

		"publicIp",
		"ipVersion",
		"ispOrg",
		"asn",
		"ipCity",
		"ipRegion",
		"ipCountry",
		"ipTimezone",
		"cloudflareColo",
		"cloudflareLoc",
		"cloudflareTls",

		"downloadMbps",
		"uploadMbps",
		"idlePingAvgMs",
		"idlePingMaxMs",
		"loadedUploadPingAvgMs",
		"loadedUploadPingMaxMs",
		"idlePingSamples",
		"loadedUploadPingSamples",
		"pingHost",
		"downloadMbUsed",
		"uploadMbUsed",
		"note",
		"hostname",
		"platform",
	];

	if (!exists) {
		fs.writeFileSync(file, columns.join(",") + "\n");
	}

	const row = columns.map((key) => csvEscape(result[key] ?? "")).join(",");
	fs.appendFileSync(file, row + "\n");
}

function writeMarkdownReport(file, r) {
	const report = `# Rogers Wireless Performance Log

Generated: ${new Date().toLocaleString()}

## Latest Test

| Field | Value |
|---|---:|
| Timestamp | ${r.timestamp} |
| Provider | ${r.provider} |
| Location | ${r.location} |
| Mode | ${r.mode || "Not specified"} |
| Public IP | ${r.publicIp || "Unavailable"} |
| IP version | ${r.ipVersion || "Unavailable"} |
| ISP / Org | ${r.ispOrg || "Unavailable"} |
| ASN | ${r.asn || "Unavailable"} |
| IP city | ${r.ipCity || "Unavailable"} |
| IP region | ${r.ipRegion || "Unavailable"} |
| IP country | ${r.ipCountry || "Unavailable"} |
| IP timezone | ${r.ipTimezone || "Unavailable"} |
| Cloudflare colo | ${r.cloudflareColo || "Unavailable"} |
| Cloudflare loc | ${r.cloudflareLoc || "Unavailable"} |
| TLS | ${r.cloudflareTls || "Unavailable"} |
| Download | ${r.downloadMbps} Mbps |
| Upload | ${r.uploadMbps} Mbps |
| Idle ping average | ${r.idlePingAvgMs} ms |
| Idle ping max | ${r.idlePingMaxMs} ms |
| Loaded upload ping average | ${r.loadedUploadPingAvgMs} ms |
| Loaded upload ping max | ${r.loadedUploadPingMaxMs} ms |
| Ping host | ${r.pingHost} |
| Notes | ${r.note || "None"} |

## Support Summary

I am documenting repeated Rogers wireless performance problems near ${r.location}.

The latest test shows:

- Download: ${r.downloadMbps} Mbps
- Upload: ${r.uploadMbps} Mbps
- Idle ping average: ${r.idlePingAvgMs} ms
- Idle ping max: ${r.idlePingMaxMs} ms
- Loaded upload ping average: ${r.loadedUploadPingAvgMs} ms
- Loaded upload ping max: ${r.loadedUploadPingMaxMs} ms
- Public IP: ${r.publicIp || "Unavailable"}
- ISP / Org: ${r.ispOrg || "Unavailable"}
- ASN: ${r.asn || "Unavailable"}
- Cloudflare colo: ${r.cloudflareColo || "Unavailable"}

The most serious issue is loaded upload latency. When upload is active, latency rises sharply, which makes hotspot use, video calls, SSH, cloud uploads, and normal interactive internet use unreliable.

I am requesting a network escalation for local tower congestion or poor wireless service quality, plus a billing adjustment or plan reduction if the service cannot be improved.
`;

	fs.writeFileSync(file, report);
}

function printResult(r) {
	console.log("\nResult");
	console.log("------");
	console.log(`Public IP:             ${r.publicIp || "Unavailable"}`);
	console.log(`ISP / ASN:             ${r.ispOrg || "Unavailable"} / ${r.asn || "Unavailable"}`);
	console.log(
		`IP region:             ${[r.ipCity, r.ipRegion, r.ipCountry].filter(Boolean).join(", ") ||
		"Unavailable"
		}`
	);
	console.log(`Cloudflare colo:       ${r.cloudflareColo || "Unavailable"}`);
	console.log(`Download:              ${r.downloadMbps} Mbps`);
	console.log(`Upload:                ${r.uploadMbps} Mbps`);
	console.log(`Idle ping avg/max:     ${r.idlePingAvgMs} / ${r.idlePingMaxMs} ms`);
	console.log(
		`Loaded upload ping:    ${r.loadedUploadPingAvgMs} / ${r.loadedUploadPingMaxMs} ms avg/max`
	);

	if (r.loadedUploadPingMaxMs > 1000) {
		console.log("\nAssessment: severe upload congestion / bufferbloat.");
	} else if (r.loadedUploadPingMaxMs > 500) {
		console.log("\nAssessment: poor loaded latency.");
	} else if (r.loadedUploadPingMaxMs > 250) {
		console.log("\nAssessment: noticeable loaded latency.");
	} else {
		console.log("\nAssessment: loaded latency is acceptable.");
	}
}

function parseArgs(argv) {
	const out = {};

	for (let i = 0; i < argv.length; i++) {
		const item = argv[i];

		if (!item.startsWith("--")) continue;

		const key = item.slice(2);

		if (key.includes("=")) {
			const [k, ...rest] = key.split("=");
			out[k] = rest.join("=");
		} else {
			const next = argv[i + 1];

			if (!next || next.startsWith("--")) {
				out[key] = true;
			} else {
				out[key] = next;
				i++;
			}
		}
	}

	return out;
}

function csvEscape(value) {
	const str = String(value);

	if (str.includes(",") || str.includes('"') || str.includes("\n")) {
		return `"${str.replace(/"/g, '""')}"`;
	}

	return str;
}

function avg(values) {
	if (!values.length) return NaN;
	return values.reduce((sum, v) => sum + v, 0) / values.length;
}

function max(values) {
	if (!values.length) return NaN;
	return Math.max(...values);
}

function round(value, places) {
	if (!Number.isFinite(value)) return "";
	const factor = 10 ** places;
	return Math.round(value * factor) / factor;
}

function sleep(ms) {
	return new Promise((resolve) => setTimeout(resolve, ms));
}