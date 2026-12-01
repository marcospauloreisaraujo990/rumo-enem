/** Erro com status HTTP e mensagem que pode ser mostrada ao usuário. */
export class ErroHttp extends Error {
  readonly status: number;

  constructor(status: number, mensagem: string) {
    super(mensagem);
    this.status = status;
  }
}
