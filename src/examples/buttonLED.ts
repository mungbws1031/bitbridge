export const buttonLEDExample = {
  name: 'Button → LED',
  firmwareSource: `// PA0=출력(LED), PA1=입력(버튼)
DDR_A = 0x01;
while (true) {
  if (IDR_A & 0x02) {
    ODR_A = 0x01;
  } else {
    ODR_A = 0x00;
  }
  delay(10);
}
`,
}
