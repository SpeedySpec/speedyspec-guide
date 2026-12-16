<?php

declare(strict_types=1);

namespace Guide\Extractor;

/** Collects symbols, edges and unresolved calls; each symbol and each (from, to, kind) edge is kept once. */
final class Inventory {
	/** @var array<string, array<string, mixed>> */
	private array $symbols = array();
	/** @var array<string, int> The rank of the kept declaration of each id. */
	private array $rank = array();
	/** @var array<string, array<string, mixed>> */
	private array $edges = array();
	/** @var array<string, string> */
	private array $preferred = array();
	/** @var list<array<string, mixed>> */
	private array $unresolved = array();
	/** @var list<array{file: string, message: string}> */
	private array $errors = array();

	public function __construct( private readonly string $base ) {}

	public function has( string $id ): bool {
		return isset( $this->symbols[ $id ] );
	}

	/**
	 * A function, class or method declaration, ranked 0 (in a stub file), 1 (empty body),
	 * 2 (inside a `function_exists` guard: a polyfill or pluggable) or 3 (real). When the same id
	 * is declared again, a higher rank replaces the kept one; otherwise the first stays. The others are kept as `alternates`.
	 *
	 * @param array<string, mixed> $symbol
	 */
	public function addDeclaration( array $symbol, int $rank ): void {
		$id = $symbol['id'];
		if ( ! isset( $this->symbols[ $id ] ) ) {
			$this->symbols[ $id ] = $symbol;
			$this->rank[ $id ]    = $rank;
			return;
		}
		$kept       = $this->symbols[ $id ];
		$alternates = $kept['alternates'] ?? array();
		$pluggable  = ! empty( $kept['pluggable'] ) || ! empty( $symbol['pluggable'] );
		if ( $rank > $this->rank[ $id ] ) {
			$alternates[]          = "{$kept['file']}:{$kept['line']}";
			$kept                  = $symbol;
			$this->rank[ $id ]   = $rank;
		} else {
			$alternates[] = "{$symbol['file']}:{$symbol['line']}";
		}
		$kept['alternates'] = $alternates;
		if ( $pluggable ) {
			$kept['pluggable'] = true;
		}
		$this->symbols[ $id ] = $kept;
	}

	/**
	 * A hook at one of its sites. A higher rank replaces the kept site (its file, line and call); equal or lower keeps
	 * the first, so the output does not depend on anything but the walk order.
	 *
	 * @param array<string, mixed> $symbol
	 */
	public function addHook( array $symbol, int $rank ): void {
		$id = $symbol['id'];
		if ( isset( $this->symbols[ $id ] ) && $rank <= $this->rank[ $id ] ) {
			return;
		}
		$this->symbols[ $id ] = $symbol;
		$this->rank[ $id ]    = $rank;
	}

	/**
	 * A symbol kept the first time its id is seen (constants and globals).
	 *
	 * @param array<string, mixed> $symbol
	 */
	public function addSymbol( array $symbol ): void {
		if ( ! isset( $this->symbols[ $symbol['id'] ] ) ) {
			$this->symbols[ $symbol['id'] ] = $symbol;
		}
	}

	/**
	 * @param string|null $preferred A target to use instead of `$to` when that symbol turns out to exist (an unqualified
	 *                               call in a namespace, which PHP resolves to the namespaced function first).
	 */
	public function addEdge( string $from, string $to, string $kind, string $file, int $line, ?string $preferred = null ): void {
		$key = "{$from}|{$to}|{$kind}|{$preferred}";
		if ( ! isset( $this->edges[ $key ] ) ) {
			$this->edges[ $key ] = array(
				'from' => $from,
				'to'   => $to,
				'kind' => $kind,
				'at'   => $this->at( $file, $line ),
			);
			if ( null !== $preferred ) {
				$this->preferred[ $key ] = $preferred;
			}
		}
	}

	public function addError( string $file, string $message ): void {
		$this->errors[] = array( 'file' => $file, 'message' => $message );
	}

	public function addUnresolved( string $from, string $code, string $file, int $line ): void {
		$this->unresolved[] = array(
			'from' => $from,
			'at'   => $this->at( $file, $line ),
			'code' => $code,
		);
	}

	/** @return array<string, mixed> */
	public function toArray(): array {
		return array(
			'base'       => $this->base,
			'version'    => '',
			'symbols'    => array_values( $this->symbols ),
			'edges'      => $this->resolvedEdges(),
			'unresolved' => $this->unresolved,
			'errors'     => $this->errors,
		);
	}

	/** @return list<array<string, mixed>> Edges with preferred targets applied, kept once per (from, to, kind). */
	private function resolvedEdges(): array {
		$out = array();
		foreach ( $this->edges as $key => $edge ) {
			if ( isset( $this->preferred[ $key ] ) && isset( $this->symbols[ $this->preferred[ $key ] ] ) ) {
				$edge['to'] = $this->preferred[ $key ];
			}
			$out[ "{$edge['from']}|{$edge['to']}|{$edge['kind']}" ] ??= $edge;
		}
		return array_values( $out );
	}

	/** @return array<string, mixed> */
	private function at( string $file, int $line ): array {
		return array(
			'kind' => 'source',
			'base' => $this->base,
			'file' => $file,
			'from' => $line,
			'to'   => $line,
		);
	}
}
