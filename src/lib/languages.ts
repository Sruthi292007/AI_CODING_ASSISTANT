export const LANGUAGES = [
  { id: 'python', label: 'Python', ext: '.py' },
  { id: 'javascript', label: 'JavaScript', ext: '.js' },
  { id: 'java', label: 'Java', ext: '.java' },
  { id: 'c', label: 'C', ext: '.c' },
  { id: 'cpp', label: 'C++', ext: '.cpp' },
] as const;

export type LanguageId = (typeof LANGUAGES)[number]['id'];

export interface Starter {
  title: string;
  code: string;
}

export const STARTERS: Record<LanguageId, Starter> = {
  python: {
    title: 'main.py',
    code: `def fibonacci(n):
    if n <= 1:
        return n
    return fibonacci(n - 1) + fibonacci(n - 2)

numbers = []
for i in range(10):
    numbers.append(fibonacci(i))

print("Fibonacci sequence:", numbers)`,
  },
  javascript: {
    title: 'main.js',
    code: `function fibonacci(n) {
  if (n <= 1) return n;
  return fibonacci(n - 1) + fibonacci(n - 2);
}

const numbers = [];
for (let i = 0; i < 10; i++) {
  numbers.push(fibonacci(i));
}

console.log("Fibonacci sequence:", numbers);`,
  },
  java: {
    title: 'Main.java',
    code: `import java.util.ArrayList;
import java.util.List;

public class Main {
    static int fibonacci(int n) {
        if (n <= 1) return n;
        return fibonacci(n - 1) + fibonacci(n - 2);
    }

    public static void main(String[] args) {
        List<Integer> numbers = new ArrayList<>();
        for (int i = 0; i < 10; i++) {
            numbers.add(fibonacci(i));
        }
        System.out.println("Fibonacci sequence: " + numbers);
    }
}`,
  },
  c: {
    title: 'main.c',
    code: `#include <stdio.h>

int fibonacci(int n) {
    if (n <= 1) return n;
    return fibonacci(n - 1) + fibonacci(n - 2);
}

int main() {
    for (int i = 0; i < 10; i++) {
        printf("%d ", fibonacci(i));
    }
    printf("\\n");
    return 0;
}`,
  },
  cpp: {
    title: 'main.cpp',
    code: `#include <iostream>
#include <vector>

int fibonacci(int n) {
    if (n <= 1) return n;
    return fibonacci(n - 1) + fibonacci(n - 2);
}

int main() {
    std::vector<int> numbers;
    for (int i = 0; i < 10; i++) {
        numbers.push_back(fibonacci(i));
    }
    std::cout << "Fibonacci sequence: ";
    for (int n : numbers) {
        std::cout << n << " ";
    }
    std::cout << std::endl;
    return 0;
}`,
  },
};
