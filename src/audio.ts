export const pcm16ToWav = (base64PCM: string): Blob => {
    const binaryString = atob(base64PCM);
    const len = binaryString.length;
    const buffer = new ArrayBuffer(len);
    const view = new DataView(buffer);
    for (let i = 0; i < len; i++) {
        view.setUint8(i, binaryString.charCodeAt(i));
    }
    const pcmData = new Int16Array(buffer);

    const numChannels = 1;
    const sampleRate = 24000;
    const byteRate = sampleRate * numChannels * 2;
    const blockAlign = numChannels * 2;
    const wavDataByteLength = pcmData.length * 2;
    const headerByteLength = 44;
    const totalLength = headerByteLength + wavDataByteLength;

    const wavBuffer = new ArrayBuffer(totalLength);
    const wavView = new DataView(wavBuffer);

    function writeString(view: DataView, offset: number, string: string) {
        for (let i = 0; i < string.length; i++) {
            view.setUint8(offset + i, string.charCodeAt(i));
        }
    }

    writeString(wavView, 0, 'RIFF');
    wavView.setUint32(4, 36 + wavDataByteLength, true);
    writeString(wavView, 8, 'WAVE');
    writeString(wavView, 12, 'fmt ');
    wavView.setUint32(16, 16, true);
    wavView.setUint16(20, 1, true);
    wavView.setUint16(22, numChannels, true);
    wavView.setUint32(24, sampleRate, true);
    wavView.setUint32(28, byteRate, true);
    wavView.setUint16(32, blockAlign, true);
    wavView.setUint16(34, 16, true);
    writeString(wavView, 36, 'data');
    wavView.setUint32(40, wavDataByteLength, true);

    for (let i = 0; i < pcmData.length; i++) {
        wavView.setInt16(44 + (i * 2), pcmData[i], true);
    }

    return new Blob([wavView], { type: 'audio/wav' });
};
