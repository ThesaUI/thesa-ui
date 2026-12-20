import { OtpField } from "@/components/ui/otp-field/component";

export function Example() {
  return (
    <OtpField
      length={6}
      name="passcode"
      onComplete={(code) => console.log(code)}
    />
  );
}
