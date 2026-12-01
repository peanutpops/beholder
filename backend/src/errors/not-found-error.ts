// Base dos erros de "recurso inexistente": o middleware de erros converte qualquer
// subclasse em 404 NOT_FOUND, então cada recurso só precisa definir a própria mensagem.
export class NotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}
