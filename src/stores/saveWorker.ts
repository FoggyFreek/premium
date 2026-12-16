import LZ from "lz-string";

self.onmessage = ({
  data,
}: MessageEvent<{ raw: string; revision: number }>) => {
  self.postMessage({
    revision: data.revision,
    compressed: LZ.compressToUTF16(data.raw),
  });
};
