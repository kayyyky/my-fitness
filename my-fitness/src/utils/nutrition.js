const macros = ['proteinG', 'carbsG', 'fatG']

export function sumNutrition(entries) {
  return entries.reduce((total, entry) => {
    total.calories += entry.calories
    for (const macro of macros) {
      if (entry[macro] == null) total.incomplete[macro] = true
      else total[macro] += entry[macro]
    }
    return total
  }, {
    calories: 0, proteinG: 0, carbsG: 0, fatG: 0,
    incomplete: { proteinG: false, carbsG: false, fatG: false },
  })
}
