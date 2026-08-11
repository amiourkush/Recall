# Deploy for free

## Backend on Render
Create a Render Web Service from the GitHub repo.
- Root Directory: `server`
- Build Command: `npm install`
- Start Command: `npm start`
- Environment variables:
  - `MONGODB_URI`
  - `JWT_SECRET`
  - `CLIENT_URL` = your frontend URL

## Frontend on Render
Create a Render Static Site from the same repo.
- Root Directory: `client`
- Build Command: `npm install && npm run build`
- Publish Directory: `dist`
- Environment variable:
  - `VITE_API_URL` = `https://YOUR-BACKEND.onrender.com/api`

After the frontend is deployed, update the backend `CLIENT_URL` to the exact frontend URL and redeploy the backend.

## MongoDB Atlas
Use an Atlas Free/M0 cluster. Add the deployed backend's network access as required by Atlas. Never commit `.env` files.
