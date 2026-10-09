# 🏙️ City Life AI
### Explore Smarter • Travel Safer • Understand Your City

**City Life AI** is a production-ready, full-stack smart-city web application designed for city residents, urban explorers, municipal planners, and tourists. The platform unites 3D interactive mapping, demographic population analytics, building cadastre records, real-time safety incident tracking, and a grounded AI assistant.

---

## 🌟 Key Highlights & Capabilities

1. **Interactive 2D & 3D City Map**
   - Tile layers: CartoDB Dark Matter, OpenStreetMap Standard, and Satellite imagery.
   - 3D perspective tilt mode and procedural 3D skyline rendering powered by Three.js.
   - Interactive layer switches: Attractions, Dining, Hospitals, Transit, 3D Buildings, and Road Hazards.
   - User Geolocation with explicit permission handling and fallback locality selector.

2. **Smart Route Calculation & Navigation**
   - Multi-modal routing: Driving, Transit, Cycling, and Walking.
   - Distance and duration estimations with turn-by-turn guidance.
   - Real-time hazard proximity detection: detects reported waterlogging, potholes, and road closures along the calculated route.

3. **City Exploration & Tourism Directory**
   - Filterable directory covering Attractions, Historical landmarks, Dining, Hotels, Hospitals, and Transit.
   - Live search, rating threshold, price tiers, and 3-way side-by-side place comparison drawer.
   - One-click bookmarking of favorite spots.

4. **Housing & Building Cadastre**
   - Documented building footprints, architectural categories, floor numbers, construction years, and housing units.
   - Data privacy: strict protection of personal household identities and private occupant records.

5. **Population Analytics & Demographic Insights**
   - Multi-year census trends (2010–2025) using Recharts interactive charts.
   - Age cohort distribution, gender ratios, household sizing, and density per square kilometer.
   - Public service accessibility index (Transit, Healthcare, Schools, and Green Spaces).

6. **Safety & Alerts Network**
   - Official municipal emergency alerts (INFO, WARNING, CRITICAL) with active broadcasts.
   - Verified road damage, waterlogging, broken streetlights, and hazard reporting.
   - Community upvoting and status tracking (pending, verified, resolved).

7. **Traffic & Meteorological Telemetry**
   - Live weather telemetry (temperature, condition, humidity, wind, and air quality) integrated with Open-Meteo.
   - Major transit corridor congestion tracking with delay estimates.

8. **AI City Assistant**
   - LLM-powered chatbot with grounded municipal databases context.
   - Generates curated 1-day tours, compares ward density, suggests dining, and flags active hazards.

9. **Resident & Visitor Dashboard**
   - Profile management (name, phone, locality, password update).
   - Saved favorites and personal submitted civic reports tracker.
   - Real-time in-app notification center.

10. **Municipal Admin Console**
    - Secure role-based administration (`ADMIN` privilege required).
    - Incident report moderation queue (Verify & Dispatch, Resolve, Reject).
    - Emergency broadcast publisher.
    - CSV dataset import with schema validation and error reporting.
    - System metrics and audit log inspection.

---

## 🚀 Quick Start Guide

### Prerequisites
- Node.js 18+ or 20+
- npm 9+

### 1. Installation
Clone the repository and install dependencies:
```bash
npm install
```

### 2. Database Initialization & Seeding
City Life AI uses Prisma ORM with SQLite out-of-the-box (`dev.db`). Initialize schema and seed realistic municipal data:
```bash
npx prisma generate
npx prisma db push
node prisma/seed.js
```

### 3. Run Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 🔑 Pre-Seeded Demo Accounts

You can test-drive every role immediately with one-click buttons on the Login page:

| Role | Email | Password | Permissions |
| :--- | :--- | :--- | :--- |
| **Administrator** | `admin@citylife.ai` | `Admin@123456` | Full Admin Console, Report Moderation, CSV Import, Alert Broadcasts |
| **Resident** | `resident@citylife.ai` | `Resident@123456` | Bookmarks, Incident Submissions, Dashboard Notifications |
| **Tourist** | `tourist@citylife.ai` | `Tourist@123456` | Tour Itineraries, Favorites, Navigation |

---

## ⚙️ Environment Variables

Create a `.env` or `.env.local` file based on `.env.example`:

```env
# Database URL (SQLite default, can be pointed to PostgreSQL / PostGIS)
DATABASE_URL="file:./dev.db"

# JWT Secret
JWT_SECRET="city_life_ai_super_secret_jwt_key_2026_production"

# Optional External API Keys (App operates with realistic fallbacks if empty)
GEMINI_API_KEY=""
NEXT_PUBLIC_MAPBOX_TOKEN=""
NEXT_PUBLIC_GOOGLE_MAPS_KEY=""
OPENWEATHER_API_KEY=""

NEXT_PUBLIC_APP_URL="http://localhost:3000"
```

---

## 📦 Production Build & Deployment

To build for production:
```bash
npm run build
npm run start
```
The application is ready for deployment on Vercel, Railway, AWS ECS, or Docker containers.

# promtaiwar
