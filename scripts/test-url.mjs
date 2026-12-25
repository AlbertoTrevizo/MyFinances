export const browserUrl = "http://127.0.0.1:3317";
export const localUrl = "postgresql://postgres:test@127.0.0.1:55432/myfinances_test";

export function checkTestUrl(url) {
  // Match the entire string so neither credentials nor driver options can redirect a connection.
  if (url !== localUrl && url !== localUrl.replace("127.0.0.1", "localhost")) {
    throw new Error("Refusing to use anything except the disposable test database");
  }
}
