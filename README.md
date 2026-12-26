# Zorith Commerce (Production Build)

An AI-powered, Shopify-style e-commerce platform built with Next.js 15, TypeScript, Tailwind CSS, Prisma, and the official `@google/genai` SDK.

## Key Features
- **Shopify-Style Admin**: Products, Orders, Customers, Themes, and Deployments with smooth transitions.
- **Products & Unlimited Media**: Create, edit, and delete products with unlimited photos/videos and external video URLs (YouTube, Vimeo, MP4). Supports **Active**, **Draft**, and **Unlisted** (live & Google-indexed via direct link, hidden from catalog) plus **Out of stock** badges.
- **Inline "SEO with Gemini"**: Directly inside Add/Edit Product—analyzes product info, discovers rankable Google Search keywords, and auto-fills SEO Title, URL Handle, and Meta Description using a free-tier Gemini model mix (`gemini-2.5-flash-lite`, `gemini-2.5-flash`, `gemini-2.0-flash`). Manual editing is always available.
- **Custom Theme Upload & Vercel / External URL**: No inbuilt themes. Upload your custom `.zip` theme, connect GitHub, and let Gemini complete and deploy it to Vercel—or paste an external theme URL (e.g., Netlify) to connect it directly to `/api/storefront/listings`.
- **Live Storefront Checkout & Orders**: Customers enter Name, Phone Number, Shipping Address, and Optional Email. Admin clicks any order to inspect full customer details and ordered items.
- **Account & 4-Letter Recovery**: Supports Google, GitHub, and Email sign-in, plus 4-letter unique per-user recovery codes sent from `listingon4@gmail.com`.

## Quick Start
1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and add your `GEMINI_API_KEY` and `SMTP_PASS` (Gmail App Password for `listingon4@gmail.com`):
   ```bash
   cp .env.example .env
   ```
3. Push the Prisma database schema:
   ```bash
   npx prisma db push
   ```
4. Run the development server:
   ```bash
   npm run dev
   ```
5. Deploy to Vercel:
   Push to GitHub and import into Vercel, adding the environment variables from `.env.example` in Vercel Project Settings.
