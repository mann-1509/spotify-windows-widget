const {
    app,
    BrowserWindow,
    ipcMain,
    shell
} = require("electron");

const path = require("path");
const http = require("http");

let mainWindow = null;
let callbackServer = null;


// ==========================================
// OPEN EXTERNAL LINKS (SPOTIFY LOGIN)
// Only ever allow Spotify's own accounts domain,
// so the renderer can't be tricked into opening
// arbitrary URLs on the user's machine.
// ==========================================

ipcMain.on(
    "open-external",
    (event, url) => {

        try {

            const parsed = new URL(url);

            if (
                parsed.protocol === "https:" &&
                parsed.hostname === "accounts.spotify.com"
            ) {

                shell.openExternal(url);

            } else {

                console.error(
                    "Blocked attempt to open non-Spotify URL:",
                    url
                );

            }

        } catch (error) {

            console.error(
                "Invalid URL for open-external:",
                error
            );

        }

    }
);


// ==========================================
// SPOTIFY CALLBACK SERVER
// ==========================================

function startSpotifyCallbackServer() {

    callbackServer = http.createServer(
        (req, res) => {

            const url = new URL(
                req.url,
                "http://127.0.0.1:5500"
            );


            // ======================================
            // SPOTIFY CALLBACK
            // ======================================

            if (url.pathname === "/callback") {

                const code =
                    url.searchParams.get("code");

                const error =
                    url.searchParams.get("error");


                console.log(
                    "Spotify callback received."
                );


                // ==================================
                // SEND CODE TO ELECTRON WINDOW
                // ==================================

                if (code && mainWindow) {

                    mainWindow.webContents.send(
                        "spotify-callback",
                        code
                    );

                    console.log(
                        "Spotify authorization code sent to widget."
                    );
                }


                // ==================================
                // RESPONSE PAGE
                // ==================================

                res.writeHead(
                    200,
                    {
                        "Content-Type":
                            "text/html; charset=utf-8"
                    }
                );


                res.end(`
                    <!DOCTYPE html>

                    <html lang="en">

                    <head>

                        <meta charset="UTF-8">

                        <meta
                            name="viewport"
                            content="width=device-width, initial-scale=1.0"
                        >

                        <title>Spotify</title>

                    </head>

                    <body style="
                        margin: 0;
                        background: #111;
                        color: white;
                        font-family: Arial, Helvetica, sans-serif;
                        text-align: center;
                        padding-top: 80px;
                    ">

                        <h2>
                            ${error
                        ? "Spotify connection failed"
                        : "Spotify connected ✓"
                    }
                        </h2>

                        <p>
                            You can close this tab.
                        </p>

                    </body>

                    </html>
                `);

                return;
            }


            // ======================================
            // UNKNOWN ROUTE
            // ======================================

            res.writeHead(404);

            res.end("Not found");
        }
    );


    // ==========================================
    // START SERVER
    // ==========================================

    callbackServer.listen(
        5500,
        "127.0.0.1",
        () => {

            console.log(
                "Spotify callback server running:"
            );

            console.log(
                "http://127.0.0.1:5500/callback"
            );

        }
    );


    callbackServer.on(
        "error",
        error => {

            console.error(
                "Callback server error:",
                error
            );

        }
    );
}


// ==========================================
// CREATE WINDOW
// ==========================================

function createWindow() {

    mainWindow =
        new BrowserWindow({

            width: 480,

            height: 200,

            frame: false,

            transparent: true,

            resizable: false,

            movable: true,

            alwaysOnTop: false,

            skipTaskbar: true,

            hasShadow: false,

            webPreferences: {

                preload:
                    path.join(
                        __dirname,
                        "preload.js"
                    ),

                nodeIntegration: false,

                contextIsolation: true,

                sandbox: true

            }

        });


    // ==========================================
    // LOAD WIDGET
    // ==========================================

    mainWindow.loadFile(
        path.join(
            __dirname,
            "index.html"
        )
    );


    // ==========================================
    // PAGE LOADED
    // ==========================================

    mainWindow.webContents.on(
        "did-finish-load",
        () => {

            console.log(
                "Music widget loaded."
            );

        }
    );


    // ==========================================
    // WINDOW CLOSED
    // ==========================================

    mainWindow.on(
        "closed",
        () => {

            mainWindow = null;

        }
    );
}


// ==========================================
// APP START
// ==========================================

app.whenReady().then(
    () => {

        console.log(
            "Electron application starting..."
        );


        startSpotifyCallbackServer();

        createWindow();


        // ======================================
        // MACOS ACTIVATE
        // ======================================

        app.on(
            "activate",
            () => {

                if (
                    BrowserWindow
                        .getAllWindows()
                        .length === 0
                ) {

                    createWindow();

                }

            }
        );

    }
);


// ==========================================
// APP CLOSE
// ==========================================

app.on(
    "window-all-closed",
    () => {

        if (callbackServer) {

            callbackServer.close();

            callbackServer = null;
        }


        if (
            process.platform !== "darwin"
        ) {

            app.quit();

        }

    }
);