/** Lists the files that this page or worker has loaded so far, with their compressed sizes. */
export function measureDownloads() {
  return performance.getEntriesByType("resource").map((entry) => ({
    url: entry.name,
    compressed: entry.encodedBodySize,
    transferred: entry.transferSize,
  }));
}
