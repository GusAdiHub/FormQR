declare module "qrcode" {
  const QRCode: {
    create(
      text: string,
      options: { errorCorrectionLevel: "H"; version?: number },
    ): {
      version: number;
      modules: {
        size: number;
        get(row: number, col: number): number;
        isReserved(row: number, col: number): number;
      };
    };
  };
  export default QRCode;
}
