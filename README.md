# GitHub Profile Analyzer API

## Project Overview
GitHub Profile Analyzer is a Node.js backend that reads public GitHub user data, derives profile insights, and stores the result in MySQL. The service exposes a small REST API for analyzing a profile, listing stored results, reading one saved profile, and deleting a saved profile.

## Features
- Analyzes a GitHub username through the public GitHub API.
- Calculates repository and account insights such as stars, forks, top language, and account age.
- Persists analysis results in MySQL with upsert behavior for repeat analyses.
- Returns stored profiles through read endpoints.
- Supports deleting a stored profile.
- Exposes a simple health check at the root route.

## Technology Stack
- Node.js
- Express.js
- MySQL
- mysql2
- Axios
- dotenv
- GitHub Public API

## Folder Structure
```
github-profile-analyzer-assignment/
├── config/
│   └── db.js
├── controllers/
│   └── githubController.js
├── routes/
│   └── github.js
├── server.js
├── schema.sql
├── env.example
├── package.json
└── README.md
```

## Installation
1. Clone the repository.
   ```bash
   git clone https://github.com/YOUR_USERNAME/github-profile-analyzer-assignment.git
   cd github-profile-analyzer-assignment
   ```
2. Install dependencies.
   ```bash
   npm install
   ```
3. Copy the environment template.
   ```bash
   copy env.example .env
   ```

## Environment Variables
Create a `.env` file with the following values:

```env
PORT=3000
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=github_analyzer
GITHUB_TOKEN=your_github_personal_access_token
```

`GITHUB_TOKEN` is optional, but it increases the GitHub API rate limit.

## Database Setup
1. Start MySQL locally.
2. Run the schema script.
   ```bash
   mysql -u root -p < schema.sql
   ```
3. Confirm that the `github_analyzer` database and `github_profiles` table were created.

## API Endpoints

### Health Check
```http
GET /
```

Example request:
```bash
curl http://localhost:3000/
```

Example response:
```json
{
  "success": true,
  "message": "🚀 GitHub Profile Analyzer API is running",
  "version": "1.0.0"
}
```

### Analyze Profile
```http
POST /api/analyze/:username
```

Example request:
```bash
curl -X POST http://localhost:3000/api/analyze/torvalds
```

Example response:
```json
{
  "success": true,
  "message": "Profile for \"torvalds\" analyzed and stored successfully",
  "data": {
    "username": "torvalds",
    "name": "Linus Torvalds",
    "bio": null,
    "avatar_url": "https://avatars.githubusercontent.com/u/1024025?v=4",
    "location": "Portland, OR",
    "blog": "",
    "email": null,
    "public_repos": 8,
    "followers": 200000,
    "following": 0,
    "insights": {
      "total_stars": 0,
      "total_forks": 0,
      "top_language": "C",
      "language_breakdown": {
        "C": 5,
        "Perl": 1
      },
      "most_starred_repo": "linux",
      "most_starred_repo_stars": 0,
      "avg_repo_size_kb": 0,
      "recently_active_repos": 0,
      "open_source_score": "100%",
      "account_age_days": 0
    },
    "github_created_at": "2005-04-03T22:13:13Z",
    "analyzed_at": "2026-07-02T00:00:00.000Z"
  }
}
```

### Get All Stored Profiles
```http
GET /api/profiles
```

Example request:
```bash
curl http://localhost:3000/api/profiles
```

Example response:
```json
{
  "success": true,
  "total": 1,
  "data": [
    {
      "id": 1,
      "username": "torvalds",
      "name": "Linus Torvalds",
      "top_language": "C",
      "analyzed_at": "2026-07-02T00:00:00.000Z"
    }
  ]
}
```

### Get One Stored Profile
```http
GET /api/profiles/:username
```

Example request:
```bash
curl http://localhost:3000/api/profiles/torvalds
```

Example response:
```json
{
  "success": true,
  "data": {
    "id": 1,
    "username": "torvalds",
    "language_breakdown": {
      "C": 5,
      "Perl": 1
    }
  }
}
```

### Delete Stored Profile
```http
DELETE /api/profiles/:username
```

Example request:
```bash
curl -X DELETE http://localhost:3000/api/profiles/torvalds
```

Example response:
```json
{
  "success": true,
  "message": "Profile \"torvalds\" deleted successfully"
}
```

## Running Locally
- Development mode:
  ```bash
  npm run dev
  ```
- Production mode:
  ```bash
  npm start
  ```

The server listens on `http://localhost:3000` unless `PORT` is changed.

## Deployment
- Set all environment variables in the target host.
- Provision a MySQL database that matches `schema.sql`.
- Run the schema migration before starting the app.
- Use `npm start` in the production process manager or container entrypoint.
- Ensure outbound access to `api.github.com` is allowed.

## Assumptions
- GitHub usernames passed to the API exist on GitHub when analysis is requested.
- The MySQL schema is created before the server starts handling requests.
- Only public GitHub data is required.
- The optional GitHub token is available through `.env` when rate limits need to be increased.

## Future Improvements
- Add automated tests for controller behavior.
- Add request validation for malformed usernames.
- Split the analysis and persistence logic into dedicated service modules.
- Add pagination support for repository collection beyond the current 100-item request.

## License
This project is licensed under the ISC License.
