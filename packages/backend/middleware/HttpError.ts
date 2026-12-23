// An error whose message is safe to show to the client
export default class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}
