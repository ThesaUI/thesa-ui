import { SearchSelect } from "@/components/ui/search-select/component";

export function Example() {
  return (
    <SearchSelect
      label="Inference model"
      defaultValue="gemini-pro"
      options={[
        { value: "gemini-pro", label: "Gemini 2.5 Pro", meta: "1M ctx", group: "Reasoning" },
        { value: "gemini-flash", label: "Gemini 2.5 Flash", meta: "Fast", group: "Speed" }
      ]}
    />
  );
}
