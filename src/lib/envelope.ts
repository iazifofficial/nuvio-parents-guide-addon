export const envelope = <T>(data: T, cached = false) => ({
  success: true,
  data,
  meta: { version: "1", cached },
});
