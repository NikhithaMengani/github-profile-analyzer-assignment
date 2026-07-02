const axios = require('axios');
const pool = require('../config/db');
require('dotenv').config();

const GITHUB_API_BASE_URL = 'https://api.github.com';
const GITHUB_PROFILE_SELECT_QUERY = `SELECT
  id, username, name, bio, avatar_url, location,
  public_repos, followers, following,
  total_stars, total_forks, top_language,
  most_starred_repo, most_starred_repo_stars,
  recently_active_repos, open_source_score,
  account_age_days, analyzed_at
 FROM github_profiles
 ORDER BY analyzed_at DESC`;

const SAVE_ANALYZED_PROFILE_QUERY = `INSERT INTO github_profiles (
  username, name, bio, avatar_url, location, blog, email,
  public_repos, followers, following,
  total_stars, total_forks,
  top_language, language_breakdown,
  most_starred_repo, most_starred_repo_stars,
  avg_repo_size_kb, recently_active_repos,
  open_source_score, account_age_days,
  github_created_at, github_updated_at, analyzed_at
) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
ON DUPLICATE KEY UPDATE
  name                    = VALUES(name),
  bio                     = VALUES(bio),
  avatar_url              = VALUES(avatar_url),
  location                = VALUES(location),
  blog                    = VALUES(blog),
  email                   = VALUES(email),
  public_repos            = VALUES(public_repos),
  followers               = VALUES(followers),
  following               = VALUES(following),
  total_stars             = VALUES(total_stars),
  total_forks             = VALUES(total_forks),
  top_language            = VALUES(top_language),
  language_breakdown      = VALUES(language_breakdown),
  most_starred_repo       = VALUES(most_starred_repo),
  most_starred_repo_stars = VALUES(most_starred_repo_stars),
  avg_repo_size_kb        = VALUES(avg_repo_size_kb),
  recently_active_repos   = VALUES(recently_active_repos),
  open_source_score       = VALUES(open_source_score),
  account_age_days        = VALUES(account_age_days),
  github_created_at       = VALUES(github_created_at),
  github_updated_at       = VALUES(github_updated_at),
  analyzed_at             = NOW()`;

const buildGitHubApiHeaders = () => {
  const headers = { Accept: 'application/vnd.github.v3+json' };

  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  return headers;
};

const fetchGitHubProfile = (username, headers) =>
  axios.get(`${GITHUB_API_BASE_URL}/users/${username}`, { headers });

const fetchGitHubRepositories = (username, headers) =>
  axios.get(`${GITHUB_API_BASE_URL}/users/${username}/repos?per_page=100&sort=updated`, {
    headers,
  });

const countRepositoryLanguages = (repositories) => {
  const languageCounts = {};

  repositories.forEach((repository) => {
    if (repository.language) {
      languageCounts[repository.language] = (languageCounts[repository.language] || 0) + 1;
    }
  });

  return languageCounts;
};

const getMostUsedLanguage = (languageCounts) =>
  Object.keys(languageCounts).sort((leftLanguage, rightLanguage) => (
    languageCounts[rightLanguage] - languageCounts[leftLanguage]
  ))[0] || null;

const getMostStarredRepository = (repositories) => repositories.reduce(
  (currentBest, repository) => (
    repository.stargazers_count > (currentBest?.stargazers_count || 0) ? repository : currentBest
  ),
  null
);

const calculateAverageRepositorySize = (repositories) => {
  if (repositories.length === 0) {
    return 0;
  }

  const totalSize = repositories.reduce((sizeTotal, repository) => sizeTotal + repository.size, 0);
  return Math.round(totalSize / repositories.length);
};

const countRecentlyActiveRepositories = (repositories) => {
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  return repositories.filter((repository) => new Date(repository.pushed_at) > thirtyDaysAgo).length;
};

const calculateOpenSourceScore = (repositories) => {
  if (repositories.length === 0) {
    return 0;
  }

  const originalRepositoryCount = repositories.filter((repository) => !repository.fork).length;
  return Math.round((originalRepositoryCount / repositories.length) * 100);
};

const calculateAccountAgeDays = (createdAt) => Math.floor(
  (Date.now() - new Date(createdAt).getTime()) / (1000 * 60 * 60 * 24)
);

const buildProfileInsights = (profile, repositories) => {
  const languageCounts = countRepositoryLanguages(repositories);
  const mostUsedLanguage = getMostUsedLanguage(languageCounts);
  const mostStarredRepository = getMostStarredRepository(repositories);
  const averageRepositorySize = calculateAverageRepositorySize(repositories);
  const recentlyActiveRepositoryCount = countRecentlyActiveRepositories(repositories);
  const openSourceScore = calculateOpenSourceScore(repositories);
  const accountAgeDays = calculateAccountAgeDays(profile.created_at);

  return {
    languageCounts,
    mostUsedLanguage,
    mostStarredRepository,
    averageRepositorySize,
    recentlyActiveRepositoryCount,
    openSourceScore,
    accountAgeDays,
  };
};

const persistAnalyzedProfile = async (profile, insights) => {
  const connection = await pool.getConnection();

  try {
    await connection.execute(SAVE_ANALYZED_PROFILE_QUERY, [
      profile.login,
      profile.name,
      profile.bio,
      profile.avatar_url,
      profile.location,
      profile.blog,
      profile.email,
      profile.public_repos,
      profile.followers,
      profile.following,
      insights.totalStars,
      insights.totalForks,
      insights.mostUsedLanguage,
      JSON.stringify(insights.languageCounts),
      insights.mostStarredRepository?.name || null,
      insights.mostStarredRepository?.stargazers_count || 0,
      insights.averageRepositorySize,
      insights.recentlyActiveRepositoryCount,
      insights.openSourceScore,
      insights.accountAgeDays,
      new Date(profile.created_at),
      new Date(profile.updated_at),
    ]);
  } finally {
    connection.release();
  }
};

const buildAnalyzedProfileResponse = (profile, insights) => ({
  username: profile.login,
  name: profile.name,
  bio: profile.bio,
  avatar_url: profile.avatar_url,
  location: profile.location,
  blog: profile.blog,
  email: profile.email,
  public_repos: profile.public_repos,
  followers: profile.followers,
  following: profile.following,
  insights: {
    total_stars: insights.totalStars,
    total_forks: insights.totalForks,
    top_language: insights.mostUsedLanguage,
    language_breakdown: insights.languageCounts,
    most_starred_repo: insights.mostStarredRepository?.name || null,
    most_starred_repo_stars: insights.mostStarredRepository?.stargazers_count || 0,
    avg_repo_size_kb: insights.averageRepositorySize,
    recently_active_repos: insights.recentlyActiveRepositoryCount,
    open_source_score: `${insights.openSourceScore}%`,
    account_age_days: insights.accountAgeDays,
  },
  github_created_at: profile.created_at,
  analyzed_at: new Date().toISOString(),
});

const sendInternalServerError = (res, error, context) => {
  if (context) {
    console.error(`${context} error:`, error.message);
  } else {
    console.error('Internal server error:', error.message);
  }

  return res.status(500).json({
    success: false,
    message: 'Internal server error',
    error: error.message,
  });
};

const analyzeProfile = async (req, res) => {
  const { username } = req.params;

  if (!username) {
    return res.status(400).json({ success: false, message: 'Username is required' });
  }

  try {
    const headers = buildGitHubApiHeaders();
    const [profileResponse, repositoriesResponse] = await Promise.all([
      fetchGitHubProfile(username, headers),
      fetchGitHubRepositories(username, headers),
    ]);

    const profile = profileResponse.data;
    const repositories = repositoriesResponse.data;
    const insights = buildProfileInsights(profile, repositories);
    const totalStars = repositories.reduce((sum, repository) => sum + repository.stargazers_count, 0);
    const totalForks = repositories.reduce((sum, repository) => sum + repository.forks_count, 0);

    await persistAnalyzedProfile(profile, {
      ...insights,
      totalStars,
      totalForks,
    });

    return res.status(200).json({
      success: true,
      message: `Profile for "${username}" analyzed and stored successfully`,
      data: buildAnalyzedProfileResponse(profile, {
        ...insights,
        totalStars,
        totalForks,
      }),
    });
  } catch (error) {
    if (error.response?.status === 404) {
      return res.status(404).json({
        success: false,
        message: `GitHub user "${username}" not found`,
      });
    }

    if (error.response?.status === 403) {
      return res.status(429).json({
        success: false,
        message: 'GitHub API rate limit exceeded. Add a GITHUB_TOKEN in .env to increase the limit.',
      });
    }

    console.error('========== FULL ERROR ==========');
    console.error(error);
    console.error('Message:', error.message);
    console.error('Code:', error.code);
    console.error('SQL Message:', error.sqlMessage);
    console.error('Response:', error.response?.data);
    console.error('================================');

    return sendInternalServerError(res, error);
  }
};

const getAllProfiles = async (req, res) => {
  try {
    const [rows] = await pool.execute(GITHUB_PROFILE_SELECT_QUERY);

    return res.status(200).json({
      success: true,
      total: rows.length,
      data: rows,
    });
  } catch (error) {
    return sendInternalServerError(res, error, 'getAllProfiles');
  }
};

const parseLanguageBreakdown = (profile) => {
  const normalizedProfile = { ...profile };

  if (typeof normalizedProfile.language_breakdown === 'string') {
    try {
      normalizedProfile.language_breakdown = JSON.parse(normalizedProfile.language_breakdown);
    } catch {
      normalizedProfile.language_breakdown = {};
    }
  }

  return normalizedProfile;
};

const getProfileByUsername = async (req, res) => {
  const { username } = req.params;

  try {
    const [rows] = await pool.execute('SELECT * FROM github_profiles WHERE username = ?', [username]);

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: `No analyzed data found for "${username}". Use POST /api/analyze/${username} first.`,
      });
    }

    return res.status(200).json({
      success: true,
      data: parseLanguageBreakdown(rows[0]),
    });
  } catch (error) {
    return sendInternalServerError(res, error, 'getProfileByUsername');
  }
};

const deleteProfile = async (req, res) => {
  const { username } = req.params;

  try {
    const [result] = await pool.execute('DELETE FROM github_profiles WHERE username = ?', [username]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: `Profile "${username}" not found` });
    }

    return res.status(200).json({ success: true, message: `Profile "${username}" deleted successfully` });
  } catch (error) {
    return sendInternalServerError(res, error, 'deleteProfile');
  }
};

module.exports = { analyzeProfile, getAllProfiles, getProfileByUsername, deleteProfile };
