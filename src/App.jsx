import { useEffect, useRef, useState } from "react";

const MAX_RECORDING_LIMIT = 180000;
function App() {
  const [isRecording, setRecording] = useState(false);
  const [recordedVideoUrl, setRecordedVideoUrl] = useState(null);
  const [errorMsg, setErrMsg] = useState("");
  const [time, setTime] = useState(0);
  const mediaRecorderRef = useRef(null);
  const recordedChunksRef = useRef(null);
  const streamRef = useRef(null);
  const timeOutRef = useRef(null);
  const videoPreviewRef = useRef(null);
  const micStreamRef = useRef(null);
  const intervalIdRef = useRef(null);
  // async function startScreenCapture() {
  //   try {
  //     streamRef.current = await navigator.mediaDevices.getDisplayMedia({
  //       video: true,
  //       audio: true,
  //     });
  //     return streamRef.current;
  //   } catch (error) {
  //     console.error("Error capturing screen", error);
  //     return null;
  //   }
  // }
  // useEffect(() => {
  //   console.log("in Effect", isRecording);
  //   if (isRecording) {
  //     setTimeout(stopRecording, 2000);
  //   }
  // }, [isRecording]);
  // function startRecording(streamRef) {
  //   mediaRecorderRef.current = new MediaRecorder(streamRef.current);
  //   mediaRecorderRef.ondataavailable = (event) => {
  //     if (event.data.size > 0) {
  //       recordedChunksRef.current.push(event.data);
  //     }
  //   };
  //   mediaRecorderRef.current.onstop = () => {
  //     const blob = new Blob(recordedChunksRef.current, { type: "video/webm" });
  //     recordedChunksRef.current = [];
  //     if (streamRef.current) {
  //       streamRef.current.getTracks().forEach((track) => track.stop());
  //       streamRef.current = null;
  //     }
  //   };
  //   mediaRecorderRef.current.start();
  //   timeOutRef.current = setTimeout(stopRecording, 3000);
  // }
  const formatTime = (timeInSeconds) => {
    const minutes = Math.floor(timeInSeconds / 60)
      .toString()
      .padStart(2, "0");
    const seconds = (timeInSeconds % 60).toString().padStart(2, "0");
    return `${minutes}:${seconds}`;
  };
  const onClickStart = async () => {
    let stream = null;
    let micStream = null;
    try {
      // 1. Get the screen stream first. The overlay appears here.
      stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: true,
      });
      streamRef.current = stream;

      // 2. Then, request the microphone stream.
      // This is wrapped in a try...catch to handle denial gracefully.
      try {
        micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        micStreamRef.current = micStream;
      } catch (micErr) {
        console.warn(
          "Microphone permission denied. Recording screen without mic audio.",
          micErr
        );
        setErrMsg(
          "Microphone permission denied. Recording screen without mic audio."
        );
        micStream = null; // Ensure micStream is null if permission denied
      }

      // 3. Proceed with recording based on which streams were successfully acquired.
      const audioContext = new AudioContext();
      const screenStreamSource = audioContext.createMediaStreamSource(stream);
      const micStreamSource = audioContext.createMediaStreamSource(micStream);
      const destination = audioContext.createMediaStreamDestination();
      screenStreamSource.connect(destination);
      micStreamSource.connect(destination);
      // Get the mixed audio track
      const mixedAudioTrack = destination.stream.getAudioTracks()[0];
      const mixedStream = new MediaStream([
        ...stream.getVideoTracks(),
        mixedAudioTrack,
      ]);
      mediaRecorderRef.current = new MediaRecorder(mixedStream);
      recordedChunksRef.current = [];
      setRecordedVideoUrl(null);
      // setUploadMessage("");
      setRecording(true);
      setErrMsg("");
      setTime(0);
      intervalIdRef.current = setInterval(() => {
        setTime((prevTime) => prevTime + 1);
      }, 1000);

      mediaRecorderRef.current.ondataavailable = (event) => {
        if (event.data.size > 0) {
          recordedChunksRef.current.push(event.data);
        }
      };

      mediaRecorderRef.current.onstop = () => {
        const recordedBlob = new Blob(recordedChunksRef.current, {
          type: "video/webm",
        });
        const url = URL.createObjectURL(recordedBlob);
        setRecordedVideoUrl(url);
        console.log(recordedBlob);

        // Upload the video to the backend
        // uploadToServer(recordedBlob);
      };

      mediaRecorderRef.current.start();

      // Set a timeout to automatically stop the recording after the max duration
      timeOutRef.current = setTimeout(() => {
        console.log("Recording stopped automatically after 3 minutes.");
        stopRecording();
      }, MAX_RECORDING_LIMIT);
    } catch (error) {
      if (error.name === "NotAllowedError") {
        setErrMsg("Please Provide Screen and audio permission");
      }
      console.log(streamRef.current, micStreamRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
      if (micStreamRef.current) {
        micStreamRef.current.getTracks().forEach((track) => track.stop());
      }
    }
  };
  function stopRecording() {
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      mediaRecorderRef.current.stop();
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((track) => track.stop());
      micStreamRef.current = null;
    }
    if (timeOutRef.current) {
      clearTimeout(timeOutRef.current);
    }
    if (intervalIdRef.current) {
      clearInterval(intervalIdRef.current);
    }
    setRecording(false);
    setTime(0);
  }
  useEffect(() => {
    const videoEl = videoPreviewRef.current;
    if (recordedVideoUrl && videoEl) {
      videoEl.src = recordedVideoUrl;
    }
    // Cleanup function for revoking the object URL
    return () => {
      if (recordedVideoUrl) {
        URL.revokeObjectURL(recordedVideoUrl);
      }
    };
  }, [recordedVideoUrl]);
  return (
    <div className="bg-black min-h-screen w-dvw flex flex-col gap-2 items-center  text-center m-auto py-4">
      <h1 className="text-amber-50 text-5xl font-bold">Screen Recorder</h1>
      <p className="text-red-600 font-bold text-lg">{errorMsg}</p>
      <h1
        className={`text-3xl ${
          isRecording ? "text-red-600" : "text-white"
        } font-bold`}
      >
        {isRecording && "Recording... "}Limit(3 Minutes) Timer:{" "}
        {formatTime(time)}
      </h1>
      <div className="flex items-center gap-4">
        <button
          className="bg-amber-50 text-2xl font-bold p-4 text-black cursor-pointer rounded-2xl"
          onClick={onClickStart}
          disabled={isRecording}
        >
          Start Recording
        </button>
        <button
          onClick={stopRecording}
          className="bg-red-700 p-4 rounded-2xl font-bold text-2xl text-amber-50 cursor-pointer"
          disabled={!isRecording}
        >
          Stop Recording
        </button>
      </div>

      {recordedVideoUrl && (
        <div className=" bg-white w-1/2 max-h-fit flex flex-col justify-between gap-4 items-center rounded-2xl p-4">
          <h3 className="text-amber-400 font-bold text-2xl">
            Recorded Video Preview
          </h3>
          <div className="w-full h-full rounded-lg">
            <video
              className="w-full h-full"
              ref={videoPreviewRef}
              controls
            ></video>
          </div>
          <a
            href={recordedVideoUrl}
            download={`recording-${new Date()}.webm`}
            className="bg-black text-xl text-white font-bold cursor-pointer rounded-2xl p-4"
          >
            Download Video
          </a>
        </div>
      )}
    </div>
  );
}

export default App;
