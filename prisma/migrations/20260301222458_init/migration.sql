-- CreateTable
CREATE TABLE "Release" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "discogsId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "year" INTEGER,
    "country" TEXT,
    "genre" TEXT,
    "style" TEXT,
    "label" TEXT,
    "coverImage" TEXT,
    "masterId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Track" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "releaseId" TEXT NOT NULL,
    "discogsPosition" TEXT,
    "title" TEXT NOT NULL,
    "artist" TEXT NOT NULL,
    "duration" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Track_releaseId_fkey" FOREIGN KEY ("releaseId") REFERENCES "Release" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "MbMatch" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "trackId" TEXT NOT NULL,
    "mbid" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "year" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "MbMatch_trackId_fkey" FOREIGN KEY ("trackId") REFERENCES "Track" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AbFeatures" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "trackId" TEXT NOT NULL,
    "bpm" REAL,
    "tempoConfidence" REAL,
    "moodAggressive" REAL,
    "moodHappy" REAL,
    "moodSad" REAL,
    "moodRelaxed" REAL,
    "moodParty" REAL,
    "moodElectronic" REAL,
    "moodAcoustic" REAL,
    "moodInstrumental" REAL,
    "danceability" REAL,
    "energy" REAL,
    "acousticness" REAL,
    "valence" REAL,
    "loudness" REAL,
    "dynamicComplexity" REAL,
    "spectralFlux" REAL,
    "spectralCentroid" REAL,
    "beatStrength" REAL,
    "onsetRate" REAL,
    "hasHighLevel" BOOLEAN NOT NULL DEFAULT false,
    "hasLowLevel" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "AbFeatures_trackId_fkey" FOREIGN KEY ("trackId") REFERENCES "Track" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "YtVideo" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "trackId" TEXT NOT NULL,
    "videoId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "channelName" TEXT,
    "viewCount" INTEGER,
    "duration" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "YtVideo_trackId_fkey" FOREIGN KEY ("trackId") REFERENCES "Track" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Playlist" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "ytPlaylistId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "seedTrackId" TEXT,
    "trackCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sessionToken" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expires" DATETIME NOT NULL,
    "accessToken" TEXT,
    "refreshToken" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "ApiCache" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "key" TEXT NOT NULL,
    "data" TEXT NOT NULL,
    "expiresAt" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE UNIQUE INDEX "Release_discogsId_key" ON "Release"("discogsId");

-- CreateIndex
CREATE UNIQUE INDEX "MbMatch_trackId_key" ON "MbMatch"("trackId");

-- CreateIndex
CREATE UNIQUE INDEX "AbFeatures_trackId_key" ON "AbFeatures"("trackId");

-- CreateIndex
CREATE UNIQUE INDEX "YtVideo_trackId_key" ON "YtVideo"("trackId");

-- CreateIndex
CREATE UNIQUE INDEX "Playlist_ytPlaylistId_key" ON "Playlist"("ytPlaylistId");

-- CreateIndex
CREATE UNIQUE INDEX "Session_sessionToken_key" ON "Session"("sessionToken");

-- CreateIndex
CREATE UNIQUE INDEX "ApiCache_key_key" ON "ApiCache"("key");
