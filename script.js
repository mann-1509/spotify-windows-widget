// ==========================================
// MUSIC WIDGET CONTROLS
// ==========================================

const widget =
    document.getElementById("widget");

const playButton =
    document.getElementById("play");

const previousButton =
    document.getElementById("previous");

const nextButton =
    document.getElementById("next");

const vinyl =
    document.getElementById("vinyl");


// ==========================================
// UPDATE WIDGET PLAYING STATE
// ==========================================

function updateWidgetState(isPlaying) {

    if (!widget) {
        return;
    }


    if (isPlaying) {

        widget.classList.add("playing");

        if (vinyl) {
            vinyl.classList.add("playing");
        }

    } else {

        widget.classList.remove("playing");

        if (vinyl) {
            vinyl.classList.remove("playing");
        }

    }

}


// ==========================================
// UPDATE PLAY BUTTON
// ==========================================

const PLAY_PATH = "M8 5v14l11-7z";
const PAUSE_PATH = "M8 5h3v14H8zm5 0h3v14h-3z";

window.updatePlayButton =
    function (paused) {

        if (!playButton) {
            return;
        }

        const iconPath =
            document.getElementById(
                "play-icon-path"
            );


        if (paused) {

            if (iconPath) {
                iconPath.setAttribute("d", PLAY_PATH);
            }

            playButton.setAttribute(
                "aria-label",
                "Play"
            );

            updateWidgetState(false);

        } else {

            if (iconPath) {
                iconPath.setAttribute("d", PAUSE_PATH);
            }

            playButton.setAttribute(
                "aria-label",
                "Pause"
            );

            updateWidgetState(true);

        }

    };


// ==========================================
// PLAY / PAUSE
// ==========================================

if (playButton) {

    playButton.addEventListener(
        "click",
        async () => {

            if (!window.spotifyControls) {

                console.log(
                    "Spotify controls not available yet."
                );

                return;
            }

            try {

                await window.spotifyControls
                    .togglePlayPause();

            } catch (error) {

                console.error(
                    "Play/Pause error:",
                    error
                );

            }

        }
    );

}


// ==========================================
// PREVIOUS TRACK
// ==========================================

if (previousButton) {

    previousButton.addEventListener(
        "click",
        async () => {

            if (!window.spotifyControls) {
                return;
            }

            try {

                await window.spotifyControls
                    .skipPrevious();

                console.log(
                    "Previous track requested."
                );

            } catch (error) {

                console.error(
                    "Previous track error:",
                    error
                );

            }

        }
    );

}


// ==========================================
// NEXT TRACK
// ==========================================

if (nextButton) {

    nextButton.addEventListener(
        "click",
        async () => {

            if (!window.spotifyControls) {
                return;
            }

            try {

                await window.spotifyControls
                    .skipNext();

                console.log(
                    "Next track requested."
                );

            } catch (error) {

                console.error(
                    "Next track error:",
                    error
                );

            }

        }
    );

}


// ==========================================
// INITIAL STATE
// ==========================================

updateWidgetState(false);