# OTLP Tracing Starter - Book Recommendation Service

This app **already has OpenTelemetry tracing instrumentation**. Follow this guide to connect it to Sentry.

## What's Already Set Up

This app includes:
- ✅ OpenTelemetry SDK configured
- ✅ Custom tracing spans throughout the code
- ✅ Multi-level trace instrumentation (database, API calls, parallel operations)
- ✅ Rich span attributes

**You just need to add Sentry as the OTLP destination!**

## Setup: Connect to Sentry (2 minutes)

### Step 1: Install Dependencies

```bash
npm install
```

### Step 2: Get Sentry OTLP Credentials

1. Go to your Sentry project
2. Navigate to **Settings → Client Keys (DSN)**
3. Click the **OpenTelemetry** tab
4. Copy these two values:
   - **OTLP Traces Endpoint**
   - **OTLP Traces Endpoint Headers** (the auth key)

### Step 3: Create `.env` File

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

Then edit `.env` and replace the placeholders with your Sentry credentials:

```bash
OTEL_EXPORTER_OTLP_TRACES_ENDPOINT=https://o{YOUR_ORG_ID}.ingest.us.sentry.io/api/{YOUR_PROJECT_ID}/integration/otlp/v1/traces
OTEL_EXPORTER_OTLP_TRACES_HEADERS=x-sentry-auth=sentry sentry_key={YOUR_PUBLIC_KEY}
```

### Step 4: Start the Service

```bash
npm start
```

### Step 5: Generate a Trace

Run this command to create a request:

```bash
curl -X POST http://localhost:3000/recommend \
  -H "Content-Type: application/json" \
  -d '{"userId": "user123"}'
```

### Step 6: View in Sentry

1. Go to **Sentry → Traces**
2. Filter by service: `book-recommendation-service`
3. Click on a trace to see the waterfall!

## What You'll See in Sentry

A beautiful multi-level waterfall showing:

```
POST /recommend (~300ms total)
├── getUserProfile (50ms) - Database query
├── getReadingHistory (60ms) - Database query
│   └── filterRecentBooks (20ms) - Nested operation
├── fetchRecommendations (135ms) - External API
│   ├── callMLModel (120ms) - ML API call
│   └── parseMLResponse (15ms) - Response parsing
├── checkBookAvailability (50ms) - Parallel checks
│   ├── checkWarehouse1 (40ms)
│   ├── checkWarehouse2 (45ms)
│   └── checkWarehouse3 (50ms)
└── cacheResults (25ms) - Cache operation
```

## Understanding the Code

### Where Traces Are Created

Look at `index.js` to see how traces are instrumented:

```javascript
// Custom span example from the code
await tracer.startActiveSpan('getUserProfile', async (span) => {
  span.setAttribute('user.id', userId);
  // Your business logic here
  span.end();
});
```

### OpenTelemetry Configuration

Check `instrument.js` to see the OTLP exporter setup:

```javascript
const traceExporter = new OTLPTraceExporter({
  url: process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT,
  headers: {
    'x-sentry-auth': process.env.OTEL_EXPORTER_OTLP_TRACES_HEADERS
  },
});
```

**That's it!** Your existing OpenTelemetry instrumentation now sends data to Sentry.

## Next Steps

- Explore span attributes in Sentry UI
- Try filtering traces by custom attributes
- Add more custom spans to your code
- Switch to a different OTLP backend anytime (vendor-neutral!)
