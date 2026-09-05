// ==========================================
// SPOTIFY CONFIGURATION
// ==========================================

const clientId =
    "7736b0b7d56f4a6fab4d7174a291bf8f";

const redirectUri =
    "http://127.0.0.1:5500/callback";

// No "streaming" scope needed — the widget doesn't
// play audio itself, it just reads and controls
// whatever device is already playing.
const scopes = [
    "user-read-email",
    "user-read-private",
    "user-read-playback-state",
    "user-modify-playback-state"
];


// ==========================================
// VARIABLES
// ==========================================

let pollTimer = null;
let lastKnownIsPlaying = false;
let lastKnownTrackId = null;


// ==========================================
// PKCE
// ==========================================

function generateRandomString(length) {

    const characters =
        "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~";

    const randomValues =
        new Uint8Array(length);

    crypto.getRandomValues(
        randomValues
    );

    let result = "";

    for (let i = 0; i < length; i++) {

        result +=
            characters[
            randomValues[i] %
            characters.length
            ];

    }

    return result;
}


async function generateCodeChallenge(verifier) {

    const data =
        new TextEncoder().encode(
            verifier
        );

    const digest =
        await crypto.subtle.digest(
            "SHA-256",
            data
        );

    return btoa(
        String.fromCharCode(
            ...new Uint8Array(digest)
        )
    )
        .replace(/\+/g, "-")
        .replace(/\//g, "_")
        .replace(/=+$/, "");
}


// ==========================================
// SPOTIFY LOGIN
// ==========================================

async function loginWithSpotify() {

    console.log(
        "Connecting to Spotify..."
    );

    const verifier =
        generateRandomString(64);

    const challenge =
        await generateCodeChallenge(
            verifier
        );

    localStorage.setItem(
        "spotify_code_verifier",
        verifier
    );

    const params =
        new URLSearchParams({

            client_id:
                clientId,

            response_type:
                "code",

            redirect_uri:
                redirectUri,

            scope:
                scopes.join(" "),

            code_challenge_method:
                "S256",

            code_challenge:
                challenge

        });

    window.spotifyBridge.openExternal(
        "https://accounts.spotify.com/authorize?" +
        params.toString()
    );
}


// ==========================================
// EXCHANGE CODE FOR TOKEN
// ==========================================

async function getAccessToken(code) {

    const verifier =
        localStorage.getItem(
            "spotify_code_verifier"
        );

    if (!verifier) {

        console.error(
            "Spotify code verifier missing."
        );

        return null;
    }

    try {

        const response =
            await fetch(
                "https://accounts.spotify.com/api/token",
                {

                    method: "POST",

                    headers: {

                        "Content-Type":
                            "application/x-www-form-urlencoded"

                    },

                    body:
                        new URLSearchParams({

                            client_id:
                                clientId,

                            grant_type:
                                "authorization_code",

                            code:
                                code,

                            redirect_uri:
                                redirectUri,

                            code_verifier:
                                verifier

                        })

                }
            );

        const data =
            await response.json();

        if (!response.ok) {

            console.error(
                "Spotify token error:",
                data
            );

            return null;
        }

        localStorage.setItem(
            "spotify_access_token",
            data.access_token
        );

        if (data.refresh_token) {

            localStorage.setItem(
                "spotify_refresh_token",
                data.refresh_token
            );

        }

        localStorage.removeItem(
            "spotify_code_verifier"
        );

        console.log(
            "Spotify token received."
        );

        scheduleTokenRefresh(
            data.expires_in
        );

        return data.access_token;

    } catch (error) {

        console.error(
            "Token request failed:",
            error
        );

        return null;
    }
}


// ==========================================
// REFRESH ACCESS TOKEN
// ==========================================

async function refreshAccessToken() {

    const refreshToken =
        localStorage.getItem(
            "spotify_refresh_token"
        );

    if (!refreshToken) {

        console.error(
            "No Spotify refresh token available."
        );

        return null;
    }

    try {

        const response =
            await fetch(
                "https://accounts.spotify.com/api/token",
                {

                    method: "POST",

                    headers: {

                        "Content-Type":
                            "application/x-www-form-urlencoded"

                    },

                    body:
                        new URLSearchParams({

                            client_id:
                                clientId,

                            grant_type:
                                "refresh_token",

                            refresh_token:
                                refreshToken

                        })

                }
            );

        const data =
            await response.json();

        if (!response.ok) {

            console.error(
                "Spotify refresh error:",
                data
            );

            return null;
        }

        localStorage.setItem(
            "spotify_access_token",
            data.access_token
        );

        // Spotify sometimes rotates the refresh token too.
        if (data.refresh_token) {

            localStorage.setItem(
                "spotify_refresh_token",
                data.refresh_token
            );

        }

        console.log(
            "Spotify token refreshed."
        );

        scheduleTokenRefresh(
            data.expires_in
        );

        return data.access_token;

    } catch (error) {

        console.error(
            "Token refresh failed:",
            error
        );

        return null;
    }
}


// ==========================================
// SCHEDULE NEXT REFRESH
// ==========================================

let refreshTimer = null;

function scheduleTokenRefresh(expiresInSeconds) {

    if (refreshTimer) {
        clearTimeout(refreshTimer);
    }

    // Refresh 60s before actual expiry, floor at 10s.
    const delay =
        Math.max(
            (expiresInSeconds - 60) * 1000,
            10000
        );

    refreshTimer =
        setTimeout(
            refreshAccessToken,
            delay
        );

}


// ==========================================
// GET TOKEN
// ==========================================

function getSpotifyAccessToken() {

    return localStorage.getItem(
        "spotify_access_token"
    );
}


// ==========================================
// SHOW ERROR IN WIDGET
// ==========================================

function showWidgetError(message) {

    const songName =
        document.getElementById(
            "song-name"
        );

    const artistName =
        document.getElementById(
            "artist-name"
        );

    if (songName) {
        songName.textContent = "Playback error";
    }

    if (artistName) {
        artistName.textContent = message;
    }

}


// ==========================================
// UPDATE SPOTIFY BUTTON
// ==========================================

function setSpotifyConnected() {

    const button =
        document.getElementById(
            "spotify-login"
        );

    if (!button) {
        return;
    }

    button.textContent =
        "Spotify Connected ✓";

    button.disabled =
        true;
}


// ==========================================
// UPDATE TRACK INFORMATION
// ==========================================

function updateTrackInformation(track) {

    if (!track) {
        return;
    }


    // Switch the widget out of the idle
    // tapestry state into the player UI.

    const widget =
        document.getElementById(
            "widget"
        );

    if (widget) {
        widget.classList.add("has-track");
    }


    // SONG NAME

    const songName =
        document.getElementById(
            "song-name"
        );

    if (songName) {

        songName.textContent =
            track.name;

    }


    // ARTIST

    const artistName =
        document.getElementById(
            "artist-name"
        );

    if (artistName) {

        artistName.textContent =
            track.artists
                .map(
                    artist =>
                        artist.name
                )
                .join(", ");

    }


    // ALBUM ART

    const albumArt =
        document.getElementById(
            "album-art"
        );

    if (
        albumArt &&
        track.album &&
        track.album.images &&
        track.album.images.length > 0
    ) {

        albumArt.src =
            track.album.images[0].url;

    }

}


// ==========================================
// POLL CURRENTLY PLAYING
// This is the core of the "remote display"
// approach — instead of the widget being its own
// playback device (which needs DRM the open-source
// Electron build doesn't have), it just asks
// Spotify every few seconds what's currently
// playing on whichever device the user already
// has active (phone, desktop app, etc.).
// ==========================================

async function fetchCurrentlyPlaying() {

    const token =
        getSpotifyAccessToken();

    if (!token) {
        return;
    }

    try {

        const response =
            await fetch(
                "https://api.spotify.com/v1/me/player/currently-playing",
                {

                    headers: {

                        "Authorization":
                            "Bearer " + token

                    }

                }
            );


        // 204 = nothing currently playing on any device.

        if (response.status === 204) {

            const widget =
                document.getElementById(
                    "widget"
                );

            if (widget) {
                widget.classList.remove("has-track");
            }

            lastKnownIsPlaying = false;
            lastKnownTrackId = null;

            return;
        }


        if (response.status === 401) {

            // Access token expired mid-poll —
            // refresh and try again next cycle.
            console.log(
                "Access token expired, refreshing..."
            );

            await refreshAccessToken();

            return;
        }


        if (!response.ok) {

            console.error(
                "Currently-playing request failed:",
                response.status
            );

            return;
        }


        const data =
            await response.json();

        if (!data || !data.item) {
            return;
        }


        if (data.item.id !== lastKnownTrackId) {

            lastKnownTrackId = data.item.id;

            updateTrackInformation(
                data.item
            );

        }

        lastKnownIsPlaying =
            data.is_playing;

        if (window.updatePlayButton) {

            window.updatePlayButton(
                !data.is_playing
            );

        }

    } catch (error) {

        console.error(
            "Currently-playing request error:",
            error
        );

    }

}


// ==========================================
// START / STOP POLLING
// ==========================================

function startPolling() {

    if (pollTimer) {
        return;
    }

    fetchCurrentlyPlaying();

    pollTimer =
        setInterval(
            fetchCurrentlyPlaying,
            4000
        );

}

function stopPolling() {

    if (pollTimer) {

        clearInterval(pollTimer);

        pollTimer = null;

    }

}


// ==========================================
// PLAYBACK CONTROLS
// These act on whatever device is currently
// active in the user's Spotify account — the
// widget doesn't need to be a device itself.
// ==========================================

async function sendPlayerCommand(method, path) {

    const token =
        getSpotifyAccessToken();

    if (!token) {
        return false;
    }

    try {

        const response =
            await fetch(
                "https://api.spotify.com/v1/me/player" + path,
                {

                    method: method,

                    headers: {

                        "Authorization":
                            "Bearer " + token

                    }

                }
            );

        if (response.status === 204 || response.ok) {
            return true;
        }

        if (response.status === 404) {

            // No active device — nothing is
            // currently playing anywhere.
            showWidgetError(
                "No active Spotify device"
            );

            return false;
        }

        if (response.status === 403) {

            showWidgetError(
                "Spotify Premium required"
            );

            return false;
        }

        console.error(
            "Player command failed:",
            response.status
        );

        return false;

    } catch (error) {

        console.error(
            "Player command request failed:",
            error
        );

        return false;
    }

}


async function togglePlayPause() {

    const success =
        lastKnownIsPlaying
            ? await sendPlayerCommand("PUT", "/pause")
            : await sendPlayerCommand("PUT", "/play");

    if (success) {

        lastKnownIsPlaying = !lastKnownIsPlaying;

        if (window.updatePlayButton) {

            window.updatePlayButton(
                !lastKnownIsPlaying
            );

        }

        // Confirm against the real state shortly after,
        // in case the command didn't fully take effect.
        setTimeout(
            fetchCurrentlyPlaying,
            800
        );

    }

}


async function skipNext() {

    const success =
        await sendPlayerCommand("POST", "/next");

    if (success) {

        setTimeout(
            fetchCurrentlyPlaying,
            800
        );

    }

}


async function skipPrevious() {

    const success =
        await sendPlayerCommand("POST", "/previous");

    if (success) {

        setTimeout(
            fetchCurrentlyPlaying,
            800
        );

    }

}


// Exposed for script.js to call from the
// transport control buttons.

window.spotifyControls = {
    togglePlayPause,
    skipNext,
    skipPrevious
};


// ==========================================
// HANDLE SPOTIFY CALLBACK
// ==========================================

async function handleSpotifyCallback(code) {

    console.log(
        "Spotify authorization received."
    );

    const token =
        await getAccessToken(code);

    if (!token) {

        console.error(
            "Could not obtain Spotify token."
        );

        return;
    }

    console.log(
        "Spotify authentication successful!"
    );

    setSpotifyConnected();

    startPolling();
}


// ==========================================
// LOGIN BUTTON
// ==========================================

document.addEventListener(
    "DOMContentLoaded",
    () => {

        const button =
            document.getElementById(
                "spotify-login"
            );

        if (button) {

            button.addEventListener(
                "click",
                loginWithSpotify
            );

        }

    }
);


// ==========================================
// ELECTRON CALLBACK
// ==========================================

if (
    window.spotifyBridge
) {

    window.spotifyBridge.onCallback(
        code => {

            handleSpotifyCallback(
                code
            );

        }
    );

}


// ==========================================
// EXISTING LOGIN
// ==========================================

if (
    getSpotifyAccessToken()
) {

    setSpotifyConnected();

    // We don't know how much life is left on a token
    // restored from a previous session, so refresh it
    // immediately and let that schedule the next one.
    refreshAccessToken().then(
        () => {
            startPolling();
        }
    );

}


console.log(
    "Spotify.js loaded."
);