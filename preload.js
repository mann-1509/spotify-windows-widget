const {
    contextBridge,
    ipcRenderer
} = require("electron");

contextBridge.exposeInMainWorld(
    "spotifyBridge",
    {
        onCallback: (callback) => {

            ipcRenderer.on(
                "spotify-callback",
                (event, code) => {

                    callback(code);

                }
            );

        },

        openExternal: (url) => {

            ipcRenderer.send(
                "open-external",
                url
            );

        }
    }
);